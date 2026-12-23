import { getCollection } from "astro:content";
import type { APIRoute } from "astro";
import { MANAGERS } from "../../install.ts";
import { PROMPT_MARKER, setupPrompt } from "../../setup-prompt.ts";
import * as models from "../../models-page.ts";

// Text readers have no picker, so list every command.
const [npm, ...others] = MANAGERS;
const install = [npm.command, ...others.map((m) => `# or: ${m.command}`)].join("\n");

export async function getStaticPaths() {
  const pages = (await getCollection("docs")).map(({ id, data, body }) => ({ slug: id, ...data, body: body ?? "" }));
  pages.push({ slug: "models", title: models.title, description: models.description, body: models.markdown() });
  return pages.map(({ slug, title, description, body }) => ({
    params: { slug }, props: { text: `# ${title}\n\n${description}\n\n${body.trim().replace(`\n${npm.command}\n`, `\n${install}\n`)}\n` },
  }));
}
export const GET: APIRoute = ({ props, site }) =>
  new Response(props.text.replace(PROMPT_MARKER, () => setupPrompt(site)), { headers: { "content-type": "text/markdown; charset=utf-8" } });
