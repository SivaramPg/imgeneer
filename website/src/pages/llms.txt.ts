import { getCollection } from "astro:content";
import type { APIRoute } from "astro";
import { genHelp } from "../../../src/help.ts";
import { DOCS } from "../nav.ts";
import { setupPrompt } from "../setup-prompt.ts";
import { whenToUse } from "../when-to-use.ts";
import * as models from "../models-page.ts";

export const GET: APIRoute = async ({ site }) => {
  const entries = new Map((await getCollection("docs")).map((e) => [e.id, e.data.description]));
  entries.set("models", models.description);
  const links = DOCS.map((d) => `- [${d.title}](${new URL(`/docs/${d.slug}.md`, site)}): ${entries.get(d.slug)}`);
  const text = `# imgeneer

> A command line tool that lets coding agents generate and edit images through OpenRouter.

${whenToUse}

## Docs

${links.join("\n")}
- [Agent skill](${new URL("/SKILL.md", site)}): Instructions for an agent that uses imgeneer.
- [About](${new URL("/about/", site)}): Who makes imgeneer, where your prompts and key go, and how to report a problem.

## Set up

${setupPrompt()}

## imgeneer gen --help

\`\`\`text
${genHelp()}
\`\`\`
`;
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
};
