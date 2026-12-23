import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { CliError } from "./errors.ts";

/** Prefilled on the consent page, where the user can change it. */
const SUGGESTED_LIMIT_USD = "25";
const LOGIN_TIMEOUT_MS = 10 * 60_000;

export function createPkce() {
  const verifier = randomBytes(32).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
}

/** Without a callback, OpenRouter shows the code on screen for the user to paste. */
export function authUrl(challenge: string, callback?: { url: string; state: string }): string {
  const url = new URL("https://openrouter.ai/auth");
  if (callback) {
    url.searchParams.set("callback_url", callback.url);
    url.searchParams.set("state", callback.state);
  }
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("key_label", "imgeneer");
  url.searchParams.set("limit", SUGGESTED_LIMIT_USD);
  return url.toString();
}

const page = (title: string, text: string) => `<!doctype html><meta charset="utf-8"><title>imgeneer</title>
<style>body{font:16px/1.5 system-ui;display:grid;place-content:center;min-height:90vh;text-align:center;color-scheme:light dark}</style>
<h1>${title}</h1><p>${text}</p>`;

/** Listen on a free local port for the redirect that carries the authorization code. */
export async function listenForCode(state: string, timeoutMs = LOGIN_TIMEOUT_MS) {
  const { promise: code, resolve, reject } = Promise.withResolvers<string>();
  code.catch(() => {}); // The caller may not be waiting yet when this rejects.
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const reply = (status: number, title: string, text: string) =>
      res.writeHead(status, { "content-type": "text/html; charset=utf-8", connection: "close" }).end(page(title, text));
    if (url.pathname !== "/callback") return reply(404, "Not found", "");
    if (url.searchParams.get("state") !== state) {
      return reply(400, "Login not recognized", "Return to the terminal and try again.");
    }
    const received = url.searchParams.get("code");
    if (!received) {
      reply(400, "Login failed", "Return to the terminal and try again.");
      return reject(new CliError("auth", "OpenRouter did not return a login code"));
    }
    reply(200, "You're logged in", "You can close this tab and return to the terminal.");
    resolve(received);
  });
  await new Promise<void>((ready, failed) => {
    server.once("error", failed);
    server.listen(0, "127.0.0.1", ready);
  });
  const timer = setTimeout(() => reject(new CliError("auth", "Login timed out")), timeoutMs);
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/callback`,
    code,
    close() {
      clearTimeout(timer);
      server.close();
      server.closeAllConnections();
    },
  };
}

/** Best effort: the URL is always printed as well. */
export function openBrowser(url: string): void {
  const [command, args]: [string, string[]] =
    process.platform === "darwin" ? ["open", [url]]
    : process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
    : ["xdg-open", [url]];
  const child = spawn(command, args, { stdio: "ignore", detached: true });
  child.on("error", () => {});
  child.unref();
}
