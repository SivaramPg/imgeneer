import { getCollection } from "astro:content";
import type { APIRoute } from "astro";
import { genHelp } from "../../../src/help.ts";
import { DOCS } from "../nav.ts";
import { setupPrompt } from "../setup-prompt.ts";
import * as models from "../models-page.ts";

export const GET: APIRoute = async ({ site }) => {
  const entries = new Map((await getCollection("docs")).map((e) => [e.id, e.data.description]));
  entries.set("models", models.description);
  const links = DOCS.map((d) => `- [${d.title}](${new URL(`/docs/${d.slug}.md`, site)}): ${entries.get(d.slug)}`);
  const text = `# imgeneer

> A command line tool that lets coding agents generate and edit images through OpenRouter.

## Docs

${links.join("\n")}
- [Agent skill](${new URL("/SKILL.md", site)}): Instructions for an agent that uses imgeneer.

## Set up

${setupPrompt(site)}

## imgeneer gen --help

\`\`\`text
${genHelp()}
\`\`\`
`;
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
};
