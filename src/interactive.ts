import * as p from "@clack/prompts";
import { randomBytes } from "node:crypto";
import { writeAuth } from "./config.ts";
import { Cancelled, CliError } from "./errors.ts";
import { DEFAULT_MODEL, MODELS, findModel, type OptionName } from "./models.ts";
import { exchangeCode } from "./openrouter.ts";
import { authUrl, createPkce, listenForCode, openBrowser } from "./oauth.ts";
import { PROVIDERS } from "./providers.ts";
import type { GenRequest } from "./request.ts";

/** Prompts go to stderr so stdout stays clean for file paths. */
const output = process.stderr;

function answer<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) throw new Cancelled();
  return value as Exclude<T, symbol>;
}

export const validateKeyShape = (key: string | undefined): string | undefined =>
  /^sk-or-[\w-]{16,}$/.test(key?.trim() ?? "") ? undefined : "An OpenRouter key starts with sk-or-";

export async function saveKey(raw: string): Promise<void> {
  const key = raw.trim();
  const problem = validateKeyShape(key);
  if (problem) throw new CliError("auth", problem);
  await PROVIDERS.openrouter.checkKey(key);
  writeAuth({ openrouter: key });
}

export async function login(method?: "browser" | "paste"): Promise<void> {
  const remote = Boolean(process.env.SSH_CONNECTION);
  const chosen = method ?? answer(await p.select({
    message: "Connect to OpenRouter",
    initialValue: remote ? "paste" : "browser",
    options: [
      { value: "browser", label: "Log in with your browser", hint: "creates a key for you" },
      { value: "paste", label: "Log in on another device", hint: "for SSH; paste a code back" },
      { value: "key", label: "Paste an API key" },
    ],
    output,
  }));

  if (chosen === "key") {
    await saveKey(answer(await p.password({ message: "OpenRouter API key", validate: validateKeyShape, output })));
  } else {
    const { verifier, challenge } = createPkce();
    const code = chosen === "paste" ? await codeFromPaste(challenge) : await codeFromBrowser(challenge);
    const key = await exchangeCode(code, verifier);
    writeAuth({ openrouter: key }); // Save first: the code works only once.
  }
  p.log.success("Connected to OpenRouter", { output });
}

async function codeFromPaste(challenge: string): Promise<string> {
  output.write(`\nOpen this URL and approve access:\n${authUrl(challenge)}\n\n`);
  return answer(await p.text({
    message: "Paste the code", validate: (v) => (v?.trim() ? undefined : "Enter the code shown in the browser"), output,
  })).trim();
}

async function codeFromBrowser(challenge: string): Promise<string> {
  const state = randomBytes(16).toString("base64url");
  const listener = await listenForCode(state);
  try {
    const url = authUrl(challenge, { url: listener.url, state });
    output.write(`\nWaiting for you to approve access in the browser. If it didn't open, use:\n${url}\n\n`);
    openBrowser(url);
    return await listener.code;
  } finally {
    listener.close();
  }
}

export async function askPrompt(): Promise<string> {
  return answer(await p.text({
    message: "What should the image show?", placeholder: "A fox mascot in a flat vector style",
    validate: (v) => (v?.trim() ? undefined : "Enter a prompt"), output,
  }));
}

export async function askRequest(defaults: GenRequest): Promise<GenRequest> {
  p.intro("imgeneer", { output });
  const prompt = await askPrompt();
  const model = answer(await p.select({
    message: "Model", initialValue: defaults.model ?? DEFAULT_MODEL,
    options: MODELS.map((m) => ({ value: m.name, label: m.title, hint: m.summary })), output,
  }));
  const request: GenRequest = { prompt, model };
  const { options } = findModel(model)!;

  for (const name of ["ratio", "size", "quality", "background"] as const satisfies readonly OptionName[]) {
    const spec = options[name];
    if (spec?.type !== "enum") continue;
    // An "auto" ratio cannot be combined with the larger sizes.
    const values = name === "size" && request.ratio === "auto" ? ["1k"] : spec.values;
    const preferred = defaults[name as "size"] ?? spec.default;
    request[name] = answer(await p.select({
      message: name[0]!.toUpperCase() + name.slice(1),
      initialValue: values.includes(String(preferred)) ? String(preferred) : values[0],
      options: values.map((value) => ({ value, label: value })), maxItems: 8, output,
    }));
  }
  // jpeg and gif defaults cannot be transparent.
  if (request.background === "transparent" && options.format) request.format = "png";
  const out = answer(await p.text({ message: "Save as", placeholder: "Leave empty to name it for you", output }));
  if (out?.trim()) request.out = out.trim();
  if (request.out && request.background === "transparent") delete request.format;
  return request;
}

export function startProgress(message: string) {
  const spinner = p.spinner({ output, indicator: "timer" });
  spinner.start(message);
  return spinner;
}
