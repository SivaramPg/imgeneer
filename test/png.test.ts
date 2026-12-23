import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { crc32, deflateSync } from "node:zlib";
import { clearHiddenColors } from "../src/png.ts";

const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};
const png = (color: number, rows: number[][], width: number) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(rows.length, 4);
  header.set([8, color, 0, 0, 0], 8);
  const data = deflateSync(Buffer.from(rows.flatMap((r) => [0, ...r])));
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", header), chunk("IDAT", data), chunk("IEND", Buffer.alloc(0))]);
};

test("only fully transparent pixels change", () => {
  const before = png(6, [[200, 10, 10, 0, 1, 2, 3, 255], [9, 9, 9, 5, 0, 0, 0, 0]], 2);
  const after = png(6, [[255, 255, 255, 0, 1, 2, 3, 255], [9, 9, 9, 5, 255, 255, 255, 0]], 2);
  assert.deepEqual(clearHiddenColors(before), after);
});

test("a real image with every row filter survives a round trip", () => {
  const cleaned = clearHiddenColors(readFileSync("assets/mascot.png"));
  assert.notDeepEqual(cleaned, readFileSync("assets/mascot.png"));
  assert.equal(clearHiddenColors(cleaned), cleaned, "nothing is left to clean");
});

test("other files are returned untouched", () => {
  const rgb = png(2, [[1, 2, 3]], 1);
  const opaque = png(6, [[1, 2, 3, 255]], 1);
  const broken = png(6, [[1, 2, 3, 0]], 1).subarray(0, 50);
  for (const file of [rgb, opaque, broken, Buffer.from("nope")]) assert.equal(clearHiddenColors(file), file);
});
