import { defineConfig } from "tsdown";

// Everything is bundled, so installs pull in no dependencies and startup stays fast.
export default defineConfig({
  entry: ["src/cli.ts"],
  format: "esm",
  platform: "node",
  target: "node22",
  minify: true,
  dts: false,
  deps: { alwaysBundle: [/.*/], onlyBundle: false },
});
