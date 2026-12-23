import { defineConfig } from "astro/config";
import { codeTheme } from "./src/styles/code-theme.mjs";

export default defineConfig({
  // Share images need an absolute URL. Set SITE_URL when building for production.
  site: process.env.SITE_URL ?? "http://localhost:4321",
  markdown: { shikiConfig: { theme: codeTheme } },
  // Model tables and artwork come from the CLI's own folders, one level up.
  vite: { server: { fs: { allow: [".."] } } },
});
