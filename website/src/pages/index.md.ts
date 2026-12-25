import type { APIRoute } from "astro";
import { MANAGERS } from "../install.ts";
import { DOCS } from "../nav.ts";
import { REPO } from "../site.ts";
import { whenToUse } from "../when-to-use.ts";

/** The homepage as Markdown. worker.js returns it at / to clients that ask for text/markdown. */
export const GET: APIRoute = ({ site }) => {
  const text = `# imgeneer: image generation your agents can run

One command in, one file path out. imgeneer is an open source command line tool that runs GPT Image 2.6 and Nano Banana 3 with your OpenRouter account.

\`\`\`bash
${MANAGERS[0].command}
imgeneer auth login   # a person does this once, in the browser
imgeneer gen "a friendly fox engineer mascot, flat vector" --background transparent -o mascot.png
\`\`\`

- stdout holds the saved path and nothing else. Add \`--json\` for the cost and generation ID.
- A wrong option, size or file path is an error that lists what is allowed. It never reaches the model, so it costs nothing.
- Without a person at the terminal, it never waits for input or opens a browser.
- Bad input, login, credits and blocked prompts each have their own exit code.

${whenToUse}

## Read more

${DOCS.map((d) => `- [${d.title}](${new URL(`/docs/${d.slug}.md`, site)})`).join("\n")}
- [Agent skill](${new URL("/SKILL.md", site)})
- [Everything for agents, including setup](${new URL("/llms.txt", site)})
- [About](${new URL("/about/", site)})
- [Source code](https://github.com/${REPO})
`;
  return new Response(text, { headers: { "content-type": "text/markdown; charset=utf-8" } });
};
