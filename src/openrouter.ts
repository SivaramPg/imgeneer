import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { CliError, clean } from "./errors.ts";
import { loadInputs, sniff } from "./images.ts";
import type { Generation, KeyInfo, Provider } from "./provider.ts";
import type { Resolved } from "./request.ts";

const LIVE = "https://openrouter.ai/api/v1";

/** Tests may point at a mock, but only on this machine, so the key cannot be redirected elsewhere. */
export function baseUrl(): string {
  const override = process.env.IMGENEER_TEST_URL;
  return override && new URL(override).hostname === "127.0.0.1" ? override : LIVE;
}

const TIMEOUT_MS = 20 * 60_000;
const MAX_RETRIES = 2;
const MAX_WAIT_SECONDS = 60;

type HttpResult = { status: number; headers: Record<string, string | string[] | undefined>; text: string };

/** `fetch` gives up after 5 minutes without headers, which a large max-quality image can exceed. */
function send(method: string, path: string, key: string | undefined, body?: unknown): Promise<HttpResult> {
  const url = new URL(baseUrl() + path);
  const payload = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const fail = (error: Error) => reject(new CliError("failed", `Could not reach OpenRouter: ${error.message}`));
    const req = (url.protocol === "http:" ? httpRequest : httpsRequest)(url, {
      method,
      headers: {
        ...(key && { authorization: `Bearer ${key}` }),
        ...(payload && { "content-type": "application/json", "content-length": Buffer.byteLength(payload) }),
      },
      signal: AbortSignal.timeout(payload && path === "/images" ? TIMEOUT_MS : 30_000),
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("error", fail);
      res.on("end", () => resolve({
        status: res.statusCode ?? 0, headers: res.headers, text: Buffer.concat(chunks).toString("utf8"),
      }));
    });
    req.on("error", fail);
    req.on("socket", (socket) => socket.setKeepAlive(true, 30_000));
    req.end(payload);
  });
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const ErrorBody = z.object({
  error: z.object({
    message: z.string().catch("Unknown error"),
    metadata: z.looseObject({
      limit_source: z.string().optional().catch(undefined),
      reasons: z.array(z.string()).optional().catch(undefined),
    }).nullish().catch(undefined),
  }),
});

export function toError(status: number, text: string): CliError {
  const error = ErrorBody.safeParse(parseJson(text)).data?.error;
  const message = clean(error?.message ?? `OpenRouter returned HTTP ${status}`).slice(0, 500);
  const reasons = error?.metadata?.reasons;
  if (reasons?.length || /moderation|safety system|content policy/i.test(message)) {
    const why = reasons?.length ? ` (${clean(reasons.join(", "))})` : "";
    return new CliError("blocked", message + why, "Reword the prompt; sending it again will not help");
  }
  if (status === 401) return new CliError("auth", message, "Run: imgeneer auth login");
  if (status === 402) return new CliError("credits", message, "Add credits: https://openrouter.ai/credits");
  if (status === 403 && (error?.metadata?.limit_source || /limit|budget/i.test(message))) {
    return new CliError("credits", message, "Raise this key's limit: https://openrouter.ai/keys");
  }
  return new CliError("failed", `${message} (HTTP ${status})`);
}

const ImageResponse = z.object({
  data: z.array(z.object({ b64_json: z.string().min(1) })).min(1),
  usage: z.object({ cost: z.number().nullish() }).nullish(),
});

const KeyResponse = z.object({
  data: z.object({ label: z.string().optional(), limit_remaining: z.number().nullish() }),
});

async function buildBody(r: Resolved): Promise<Record<string, unknown>> {
  const { refs, markup } = await loadInputs(r.ref, r.markup);
  const passthrough = { complexity: r.complexity, moderation: r.moderation };
  const body = {
    model: r.model.id,
    prompt: r.prompt,
    size: r.pixels,
    resolution: r.resolution,
    aspect_ratio: r.ratio,
    quality: r.quality,
    n: r.count > 1 ? r.count : undefined,
    output_format: r.format,
    background: r.background,
    output_compression: r.compression,
    frame_count: r.frames,
    frame_duration_ms: r.delay,
    input_references: refs.length ? refs : undefined,
    markup,
    provider: r.complexity || r.moderation ? { options: { openai: passthrough } } : undefined,
  };
  return JSON.parse(JSON.stringify(body)) as Record<string, unknown>;
}

async function generate(
  body: Record<string, unknown>, key: string, onRetry?: (seconds: number) => void,
): Promise<Generation> {
  for (let attempt = 0; ; attempt++) {
    const res = await send("POST", "/images", key, body);
    const id = typeof res.headers["x-generation-id"] === "string" ? clean(res.headers["x-generation-id"]) : undefined;

    if (res.status >= 200 && res.status < 300) {
      const json = parseJson(res.text);
      if (ErrorBody.safeParse(json).success) throw toError(res.status, res.text);
      const parsed = ImageResponse.safeParse(json);
      if (!parsed.success) {
        throw new CliError("failed", "OpenRouter returned no image", id && `It may have been billed. Generation: ${id}`);
      }
      return {
        images: parsed.data.data.map(({ b64_json }) => {
          const bytes = Buffer.from(b64_json, "base64");
          return { bytes, extension: sniff(bytes) ?? "bin" };
        }),
        cost: parsed.data.usage?.cost ?? undefined,
        id,
      };
    }

    // Retry only rejections made before generation, so a retry can never be billed twice.
    const inFlight = res.status === 402 && res.text.includes("openrouter_in_flight_budget");
    const header = Number(res.headers["retry-after"]);
    const wait = Number.isFinite(header) && header > 0 ? header : 2 ** (attempt + 1);
    if ((res.status !== 429 && !inFlight) || attempt >= MAX_RETRIES || wait > MAX_WAIT_SECONDS) {
      throw toError(res.status, res.text);
    }
    onRetry?.(wait);
    await sleep(wait * 1000);
  }
}

async function checkKey(key: string): Promise<KeyInfo> {
  const res = await send("GET", "/key", key);
  if (res.status !== 200) throw toError(res.status, res.text);
  const data = KeyResponse.safeParse(parseJson(res.text)).data?.data;
  return { label: data?.label && clean(data.label), limitRemaining: data?.limit_remaining };
}

export async function exchangeCode(code: string, verifier: string): Promise<string> {
  const res = await send("POST", "/auth/keys", undefined, {
    code, code_verifier: verifier, code_challenge_method: "S256",
  });
  const key = z.object({ key: z.string().min(1) }).safeParse(parseJson(res.text)).data?.key;
  if (res.status !== 200 || !key) {
    throw new CliError("auth", `Login failed: ${toError(res.status, res.text).message}`, "Run: imgeneer auth login");
  }
  return key;
}

export const openrouter: Provider = { name: "openrouter", title: "OpenRouter", buildBody, generate, checkKey };
