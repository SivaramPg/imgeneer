import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MODELS } from "../src/models.ts";

const skill = readFileSync("skills/imgeneer/SKILL.md", "utf8");

test("the skill's frontmatter meets the Agent Skills spec", () => {
  const frontmatter = skill.match(/^---\n([\s\S]+?)\n---\n/)![1]!;
  const fields = Object.fromEntries(frontmatter.split("\n").map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 2)]));
  assert.equal(fields.name, "imgeneer");
  assert(fields.description!.length <= 1024 && fields.compatibility!.length <= 500);
  for (const value of Object.values(fields)) assert(!/: | #/.test(value), "needs quoting in YAML");
});

test("the skill mentions only options and models that exist", () => {
  const known = new Set([...MODELS.flatMap((m) => Object.keys(m.options)), "model", "out", "json", "force", "dry-run", "version"]);
  for (const [, flag] of skill.matchAll(/(?<![\w-])--([a-z][a-z-]*)/g)) assert(known.has(flag!), `--${flag}`);
  for (const m of MODELS) assert(skill.includes(`\`${m.name}\``), m.name);
});
