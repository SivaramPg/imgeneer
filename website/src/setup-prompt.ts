import { MANAGERS } from "./install.ts";
import { REPO } from "./site.ts";

/** What a person pastes into their coding agent to set imgeneer up. */
export const setupPrompt = (site: URL | undefined, install: string = MANAGERS[0].command) => `Set up imgeneer, a command line tool for generating and editing images, so you can use it for me.

1. Run \`imgeneer --version\`. If it isn't installed, run \`${install}\`. It needs Node 22.18 or newer.
2. Add its skill: \`npx skills add ${REPO ?? new URL("/SKILL.md", site)} -y\`. Then read the skill.
3. Run \`imgeneer auth status\`. If it exits with code 3, ask me to run \`imgeneer auth login\` in my own terminal, and wait. Never ask me for an API key.
4. Don't generate anything yet, because each image costs money. Tell me when you're ready, and suggest one image this project could use.`;

/** Written in the Markdown docs where the prompt belongs. */
export const PROMPT_MARKER = "SETUP_PROMPT";
