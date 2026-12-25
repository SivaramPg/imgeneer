// Puts the built site and worker.js where `cf deploy --prebuilt` expects them.
// `cf deploy dist` can't include a script, and Astro's Cloudflare adapter is meant for sites rendered on request.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import config from "../cloudflare.config.ts";

process.chdir(`${import.meta.dirname}/..`);
const output = ".cloudflare/output";
const worker = `${output}/v1/workers/default`;
rmSync(output, { recursive: true, force: true });
mkdirSync(`${worker}/bundle`, { recursive: true });
cpSync("dist", `${worker}/assets`, { recursive: true });
cpSync("worker.js", `${worker}/bundle/worker.js`);
const manifest = { type: "complete", mainModule: "worker.js", modules: { "worker.js": { type: "esm" } } };
writeFileSync(`${worker}/worker.config.json`, JSON.stringify({ ...config.worker, manifest }));
writeFileSync(`${output}/v1/config.json`, JSON.stringify({ buildContext: { isPreview: false } }));
