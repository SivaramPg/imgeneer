import { defineConfig } from "astro/config";
import { codeTheme } from "./src/styles/code-theme.mjs";

export default defineConfig({
  // Used for share images, canonical links, llms.txt and the agent prompt.
  site: process.env.SITE_URL ?? "https://imgeneer.sivaram.dev",
  markdown: { shikiConfig: { theme: codeTheme } },
  // Model tables and artwork come from the CLI's own folders, one level up.
  vite: { server: { fs: { allow: [".."] } } },
});
