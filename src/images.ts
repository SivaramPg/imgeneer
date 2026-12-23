import { readFile } from "node:fs/promises";
import { usage } from "./errors.ts";
import { clearHiddenColors } from "./png.ts";

/** Identify an image from its first bytes. File names and media types can be wrong. */
export function sniff(bytes: Buffer): "png" | "jpg" | "webp" | "gif" | undefined {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "webp";
  if (/^GIF8[79]a/.test(bytes.toString("latin1", 0, 6))) return "gif";
  return undefined;
}

const MAX_BYTES = 50 * 1024 * 1024;

async function load(source: string, clean = false): Promise<{ url: string; bytes?: Buffer }> {
  if (/^https?:\/\//i.test(source)) return { url: source };
  let bytes: Buffer;
  try {
    bytes = await readFile(source);
  } catch (error) {
    throw usage(`Cannot read image ${source}: ${(error as NodeJS.ErrnoException).code ?? "unknown error"}`);
  }
  const kind = sniff(bytes);
  if (!kind) throw usage(`${source} is not a png, jpeg, webp or gif image`);
  if (bytes.length > MAX_BYTES) throw usage(`${source} is over 50 MB`);
  const upload = clean && kind === "png" ? clearHiddenColors(bytes) : bytes;
  return { url: `data:image/${kind === "jpg" ? "jpeg" : kind};base64,${upload.toString("base64")}`, bytes };
}

const pngSize = (bytes: Buffer) => `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
const part = (url: string) => ({ type: "image_url", image_url: { url } });

export async function loadInputs(refs: string[], markupSource?: string) {
  const [images, markup] = await Promise.all([
    Promise.all(refs.map((ref) => load(ref, true))),
    markupSource ? load(markupSource) : undefined,
  ]);
  if (markup?.bytes) {
    if (sniff(markup.bytes) !== "png" || markup.bytes.length < 24) throw usage("markup must be a PNG");
    const first = images[0]?.bytes;
    if (first && sniff(first) === "png" && first.length >= 24 && pngSize(first) !== pngSize(markup.bytes)) {
      throw usage(`markup is ${pngSize(markup.bytes)} but the first ref is ${pngSize(first)}; they must match`);
    }
  }
  return { refs: images.map((i) => part(i.url)), markup: markup && part(markup.url) };
}
