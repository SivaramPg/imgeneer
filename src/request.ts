import { z } from "zod";
import { usage } from "./errors.ts";
import { DEFAULT_MODEL, MODELS, describeValues, findModel, type Model, type OptionName } from "./models.ts";

/** What a caller may send, by flags or `--input`. Model-specific checks happen in `resolve`. */
export const RequestSchema = z.strictObject({
  prompt: z.string().optional(),
  model: z.string().optional(),
  out: z.string().min(1).optional(),
  size: z.string().optional(),
  ratio: z.string().optional(),
  quality: z.string().optional(),
  count: z.int().optional(),
  format: z.string().optional(),
  background: z.string().optional(),
  compression: z.int().optional(),
  ref: z.union([z.string().min(1).transform((r) => [r]), z.array(z.string().min(1))]).optional(),
  markup: z.string().min(1).optional(),
  complexity: z.string().optional(),
  moderation: z.string().optional(),
  frames: z.int().optional(),
  delay: z.int().optional(),
});
export type GenRequest = z.infer<typeof RequestSchema>;

export type Resolved = {
  model: Model;
  prompt: string;
  out?: string;
  /** Exact pixels, when the model is sized that way. */
  pixels?: string;
  /** Resolution tier, when the model takes one. */
  resolution?: string;
  ratio?: string;
  quality?: string;
  count: number;
  format?: string;
  background?: string;
  compression?: number;
  ref: string[];
  markup?: string;
  complexity?: string;
  moderation?: string;
  frames?: number;
  delay?: number;
};

export function parseSchema<T>(schema: z.ZodType<T>, value: unknown, source: string): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issues = result.error.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ` : "") + i.message);
  throw usage(`Invalid ${source}: ${issues.join("; ")}`);
}

const OPTION_NAMES = [
  "size", "ratio", "quality", "count", "format", "background", "compression",
  "ref", "markup", "complexity", "moderation", "frames", "delay",
] as const satisfies readonly OptionName[];

export const formatFromPath = (path: string | undefined): string | undefined => {
  const ext = path?.match(/\.(png|jpe?g|webp|gif)$/i)?.[1]?.toLowerCase();
  return ext === "jpg" ? "jpeg" : ext;
};

/**
 * Check a request against its model and fill in defaults. Throws before anything is sent.
 * `defaults` come from the user's config: ones the chosen model cannot use are skipped.
 */
export function resolve(request: GenRequest, defaults: GenRequest = {}): Resolved {
  const modelName = request.model ?? defaults.model ?? DEFAULT_MODEL;
  const model = findModel(modelName);
  if (!model) {
    throw usage(`Unknown model "${modelName}"`, `Use one of: ${MODELS.map((m) => m.name).join(", ")}`);
  }

  const prompt = request.prompt?.replaceAll("\0", "").trim();
  if (!prompt) throw usage("A prompt is required", 'imgeneer gen "<prompt>", or pipe it: imgeneer gen - < prompt.txt');

  const values: Partial<Record<OptionName, unknown>> = {};
  for (const name of OPTION_NAMES) {
    const spec = model.options[name];
    const explicit = request[name];
    if (explicit !== undefined) {
      if (!spec) {
        const others = MODELS.filter((m) => m.options[name]).map((m) => m.name);
        throw usage(`${model.name} does not support ${name}`, `Models that do: ${others.join(", ")}`);
      }
      const problem = check(name, model, explicit);
      if (problem) throw usage(problem, `See: imgeneer models ${model.name}`);
      values[name] = normalize(name, explicit);
      continue;
    }
    if (!spec) continue;
    const configured = defaults[name];
    values[name] = configured !== undefined && !check(name, model, configured) ? normalize(name, configured) : spec.default;
  }

  // The output extension picks the format, unless one was given.
  const wanted = formatFromPath(request.out);
  if (model.options.format && wanted) {
    if (request.format && normalize("format", request.format) !== wanted) {
      throw usage(`--out ends in .${wanted} but format is ${request.format}`);
    }
    values.format = wanted;
  }

  const r = values as Omit<Resolved, "model" | "prompt"> & { size?: string };
  const { size, ...rest } = r;
  const resolved: Resolved = { ...rest, model, prompt, out: request.out, count: r.count ?? 1, ref: r.ref ?? [] };

  if (r.markup && !resolved.ref.length) throw usage("markup needs a ref image to edit");
  if (r.background === "transparent" && r.format && !["png", "webp"].includes(r.format)) {
    if (request.background) throw usage(`A transparent background needs png or webp, not ${r.format}`);
    delete resolved.background;
  }
  if (r.compression !== undefined && !["jpeg", "webp"].includes(r.format ?? "")) {
    throw usage("compression works only with jpeg or webp");
  }
  if ((r.frames !== undefined || r.delay !== undefined) && r.format !== "gif") {
    throw usage("frames and delay work only with gif", "Add --format gif");
  }

  if (model.sizing === "resolution") {
    resolved.resolution = size?.toUpperCase();
    return resolved;
  }

  if (size && /^\d+x\d+$/.test(size)) {
    if (request.ratio) throw usage("Use either ratio or an exact WxH size, not both");
    checkPixels(size, r.format === "gif");
    resolved.pixels = size;
    delete resolved.ratio;
  } else if (size && size !== "1k") {
    if (r.format === "gif") {
      if (request.size) throw usage("gif frames share one pixel budget, so size tiers above 1k do not apply", "Use 1k or an exact WxH");
    } else if (r.ratio === "auto") {
      if (request.size) throw usage(`ratio auto works only at 1k on ${model.name}`, "Pick a ratio, or drop the size");
    } else {
      resolved.pixels = tierToPixels(size, r.ratio ?? "1:1");
      delete resolved.ratio;
    }
  }
  return resolved;
}

function normalize(name: OptionName, value: unknown): unknown {
  if (typeof value !== "string" || name === "markup") return value;
  const lower = value.toLowerCase();
  return name === "format" && lower === "jpg" ? "jpeg" : lower;
}

function check(name: OptionName, model: Model, raw: unknown): string | undefined {
  const spec = model.options[name];
  if (!spec) return `${model.name} does not support ${name}`;
  const value = normalize(name, raw);
  if (spec.type === "enum") {
    if (spec.values.includes(String(value)) || (spec.pixels && /^\d{2,4}x\d{2,4}$/.test(String(value)))) return;
  } else if (spec.type === "integer") {
    if (Number.isInteger(value) && Number(value) >= spec.min && Number(value) <= spec.max) return;
  } else {
    const count = Array.isArray(value) ? value.length : 1;
    if (count <= spec.max) return;
    return `${model.name} accepts ${describeValues(spec)} ${name} images, got ${count}`;
  }
  return `${name} "${String(raw)}" is not valid for ${model.name}. Use ${describeValues(spec)}`;
}

const MAX_PIXELS = 8_294_400;
const MIN_PIXELS = 655_360;
const MAX_EDGE = 3840;

function checkPixels(size: string, animated: boolean): void {
  const [w = 0, h = 0] = size.split("x").map(Number);
  if (!w || !h || w % 16 || h % 16) throw usage(`Size ${size}: both edges must be multiples of 16`);
  if (Math.max(w, h) > MAX_EDGE) throw usage(`Size ${size}: edges can be at most ${MAX_EDGE}`);
  if (Math.max(w, h) > 3 * Math.min(w, h)) throw usage(`Size ${size}: the ratio must be between 1:3 and 3:1`);
  if (w * h > MAX_PIXELS || (!animated && w * h < MIN_PIXELS)) {
    throw usage(`Size ${size}: total pixels must be between ${MIN_PIXELS} and ${MAX_PIXELS}`);
  }
}

/** GPT Image ignores `resolution`, so tiers above 1k become the largest legal pixel size. */
export function tierToPixels(tier: string, ratio: string): string {
  const [a = 1, b = 1] = ratio.split(":").map(Number);
  const aspect = Math.max(a, b) / Math.min(a, b);
  const target = tier === "4k" ? MAX_EDGE : 2048;
  const long = Math.floor(Math.min(target, Math.sqrt(MAX_PIXELS * aspect)) / 16) * 16;
  let short = Math.round(long / aspect / 16) * 16;
  if (long * short > MAX_PIXELS) short -= 16;
  if (long > 3 * short) short += 16;
  return a >= b ? `${long}x${short}` : `${short}x${long}`;
}
