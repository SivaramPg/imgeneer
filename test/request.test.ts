import assert from "node:assert/strict";
import { test } from "node:test";
import { CliError } from "../src/errors.ts";
import { MODELS } from "../src/models.ts";
import { resolve, tierToPixels, type GenRequest } from "../src/request.ts";

const rejects = (request: GenRequest, pattern: RegExp) =>
  assert.throws(() => resolve({ prompt: "x", ...request }), (e) => e instanceof CliError && e.kind === "usage" && pattern.test(e.message));

test("every GPT tier and ratio gives a legal pixel size", () => {
  const ratios = MODELS[0]!.options.ratio!;
  assert(ratios.type === "enum");
  for (const ratio of ratios.values.filter((r) => r !== "auto")) {
    for (const tier of ["2k", "4k"]) {
      const [w, h] = tierToPixels(tier, ratio).split("x").map(Number) as [number, number];
      const [a, b] = ratio.split(":").map(Number) as [number, number];
      const label = `${tier} ${ratio} ${w}x${h}`;
      assert(w % 16 === 0 && h % 16 === 0, label);
      assert(Math.max(w, h) <= 3840 && w * h <= 8_294_400 && w * h >= 655_360, label);
      assert(Math.max(w, h) <= 3 * Math.min(w, h), label);
      assert(Math.abs(w / h / (a / b) - 1) < 0.02, label);
    }
  }
  assert.equal(tierToPixels("4k", "1:1"), "2880x2880");
  assert.equal(tierToPixels("2k", "16:9"), "2048x1152");
  assert.equal(tierToPixels("4k", "9:16"), "2160x3840");
});

test("defaults are explicit", () => {
  const r = resolve({ prompt: " fox " });
  assert.equal(r.prompt, "fox");
  assert.deepEqual([r.model.name, r.ratio, r.quality, r.format, r.pixels], ["flare", "1:1", "medium", "png", undefined]);
  const nano = resolve({ prompt: "x", model: "nano", size: "8K" });
  assert.deepEqual([nano.resolution, nano.quality, nano.format], ["8K", undefined, undefined]);
});

test("a pixel size is never sent with a ratio", () => {
  assert.equal(resolve({ prompt: "x", size: "2k", ratio: "16:9" }).ratio, undefined);
  assert.equal(resolve({ prompt: "x", size: "1536x864" }).ratio, undefined);
  rejects({ size: "1536x864", ratio: "1:1" }, /not both/);
});

test("rejects what the model cannot do", () => {
  rejects({ model: "dalle" }, /Unknown model/);
  rejects({ prompt: "  " }, /prompt is required/);
  rejects({ model: "nano", quality: "high" }, /does not support quality/);
  rejects({ model: "nano", count: 2 }, /does not support count/);
  rejects({ size: "8k" }, /not valid for flare/);
  rejects({ ratio: "8:1" }, /not valid for flare/);
  rejects({ size: "1000x1000" }, /multiples of 16/);
  rejects({ size: "3840x3840" }, /total pixels/);
  rejects({ size: "512x512" }, /total pixels/);
  rejects({ size: "2k", ratio: "auto" }, /auto/);
  rejects({ count: 11 }, /count/);
  rejects({ background: "transparent", format: "jpeg" }, /png or webp/);
  rejects({ compression: 50 }, /jpeg or webp/);
  rejects({ frames: 4 }, /only with gif/);
  rejects({ format: "gif", size: "4k" }, /gif/);
  rejects({ markup: "m.png" }, /needs a ref/);
  rejects({ format: "png", out: "a.jpg" }, /ends in/);
});

test("the out extension picks the format", () => {
  assert.equal(resolve({ prompt: "x", out: "a.JPG" }).format, "jpeg");
  assert.equal(resolve({ prompt: "x", out: "a.webp" }, { format: "png" }).format, "webp");
});

test("config defaults the model cannot use are skipped", () => {
  const defaults = { quality: "high", size: "8k", format: "webp" };
  assert.equal(resolve({ prompt: "x", model: "nano" }, defaults).resolution, "8K");
  const flare = resolve({ prompt: "x" }, defaults);
  assert.deepEqual([flare.quality, flare.pixels, flare.format], ["high", undefined, "webp"]);
  assert.equal(resolve({ prompt: "x", format: "gif" }, { size: "4k" }).pixels, undefined);
});
