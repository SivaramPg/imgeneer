import { crc32, deflateSync, inflateSync } from "node:zlib";

/**
 * Turn fully transparent pixels white. Generated images often keep colors under their clear areas,
 * and models that receive such a file as a reference paint those colors back in as a background.
 * Handles 8-bit RGBA without interlacing, which is what the models return. Anything else, damaged
 * files included, is returned as is.
 */
export function clearHiddenColors(png: Buffer): Buffer {
  try {
    return rewrite(png) ?? png;
  } catch {
    return png;
  }
}

const BPP = 4;

function rewrite(png: Buffer): Buffer | undefined {
  const chunks: { type: string; data: Buffer }[] = [];
  for (let at = 8; at + 12 <= png.length;) {
    const length = png.readUInt32BE(at);
    chunks.push({ type: png.toString("latin1", at + 4, at + 8), data: png.subarray(at + 8, at + 8 + length) });
    at += 12 + length;
  }
  const header = chunks[0];
  if (header?.type !== "IHDR") return;
  const width = header.data.readUInt32BE(0);
  const height = header.data.readUInt32BE(4);
  const [depth, color, , , interlace] = header.data.subarray(8);
  if (depth !== 8 || color !== 6 || interlace !== 0) return;

  const stride = width * BPP;
  const size = (stride + 1) * height;
  const filtered = inflateSync(Buffer.concat(chunks.filter((c) => c.type === "IDAT").map((c) => c.data)), { maxOutputLength: size });
  if (filtered.length !== size) return;

  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = filtered[y * (stride + 1)]!;
    if (filter > 4) return;
    for (let x = 0; x < stride; x++) {
      pixels[y * stride + x] = filtered[y * (stride + 1) + 1 + x]! + predict(filter, pixels, x, y, stride);
    }
  }

  let changed = false;
  for (let i = 0; i < pixels.length; i += BPP) {
    if (pixels[i + 3] === 0 && (pixels[i]! & pixels[i + 1]! & pixels[i + 2]!) !== 255) {
      pixels.fill(255, i, i + 3);
      changed = true;
    }
  }
  if (!changed) return;

  // Each row keeps its original filter, so the file compresses about as well as before.
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    for (let x = 0; x < stride; x++) {
      filtered[row + 1 + x] = pixels[y * stride + x]! - predict(filtered[row]!, pixels, x, y, stride);
    }
  }
  const data = deflateSync(filtered);
  const first = chunks.findIndex((c) => c.type === "IDAT");
  const kept = chunks.flatMap((c, i) => (c.type !== "IDAT" ? [c] : i === first ? [{ type: "IDAT", data }] : []));
  return Buffer.concat([png.subarray(0, 8), ...kept.map(encodeChunk)]);
}

/** The PNG row predictors: none, left, up, average and Paeth. */
function predict(filter: number, pixels: Buffer, x: number, y: number, stride: number): number {
  if (filter === 0) return 0;
  const at = y * stride + x;
  const left = x >= BPP ? pixels[at - BPP]! : 0;
  if (filter === 1) return left;
  const up = y > 0 ? pixels[at - stride]! : 0;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  const corner = x >= BPP && y > 0 ? pixels[at - stride - BPP]! : 0;
  const base = left + up - corner;
  const [a, b, c] = [Math.abs(base - left), Math.abs(base - up), Math.abs(base - corner)];
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

function encodeChunk({ type, data }: { type: string; data: Buffer }): Buffer {
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, "latin1");
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, data.length + 8)), data.length + 8);
  return chunk;
}
