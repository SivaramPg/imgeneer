/** The build bundles its dependencies, so their license notices must ship with it. */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const seen = new Set<string>();
const notices: string[] = [];
function add(name: string): void {
  if (seen.has(name)) return;
  seen.add(name);
  const dir = join("node_modules", name);
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { version: string; license: string; dependencies?: object };
  const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
  notices.push(`${name} ${pkg.version} (${pkg.license})\n\n${file ? readFileSync(join(dir, file), "utf8").trim() : "No license file in package"}`);
  Object.keys(pkg.dependencies ?? {}).forEach(add);
}
["@clack/prompts", "zod"].forEach(add);
writeFileSync("dist/THIRD-PARTY-LICENSES.txt", `${notices.join(`\n\n${"-".repeat(72)}\n\n`)}\n`);
