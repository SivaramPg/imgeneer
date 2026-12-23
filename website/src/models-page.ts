import { MODELS, describeValues, type OptionSpec } from "../../src/models.ts";

export const title = "Models and options";
export const description = "Everything each model accepts. This page is generated from the tables imgeneer validates against.";

const row = ([name, spec]: [string, OptionSpec]) => ({
  flag: `--${name}`, values: describeValues(spec).replaceAll("|", ", "), fallback: spec.default, text: spec.description,
});
/** Models that share a table are shown together. */
export const groups = [...new Set(MODELS.map((m) => m.options))].map((options) => ({
  models: MODELS.filter((m) => m.options === options),
  rows: Object.entries(options).map(row),
}));
export const heading = (names: string[]) => names.join(" and ");
export const sizingNotes = [
  "On flare and sunburst, 1k gives a long edge of up to 1536 px. 2k and 4k are converted to the largest exact size that fits your ratio, so 4k at 16:9 is 3840x2160 and 4k at 1:1 is 2880x2880.",
  "An exact size such as 1536x864 replaces the ratio, so give one or the other.",
  "nano picks its own file type: JPEG in our tests, or PNG with a transparent background. The saved file gets the extension that matches, so use the path imgeneer prints.",
];

export const markdown = () => [
  ...groups.map((g) => [
    `## ${heading(g.models.map((m) => m.name))}`,
    ...g.models.map((m) => `- ${m.name}: ${m.title}, \`${m.id}\`. ${m.summary}.`),
    "",
    ...g.rows.map((r) => `- \`${r.flag}\` ${r.values}${r.fallback === undefined ? "" : ` (default ${r.fallback})`}: ${r.text}`),
  ].join("\n")),
  `## Sizes and file types\n${sizingNotes.map((n) => `- ${n}`).join("\n")}`,
].join("\n\n");
