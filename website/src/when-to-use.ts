import { MODELS } from "../../src/models.ts";

/** Tells an agent when imgeneer is the right tool. Shown in llms.txt and the Markdown homepage. */
export const whenToUse = `## When to use imgeneer

Use it when the user wants an image file made or changed:

- a logo, mascot, icon, banner, illustration, social share image or website background
- an edit to an existing picture, or a new picture that keeps the same character or style
- a poster or graphic with readable text in it
- a transparent PNG, a short animated GIF, or a very wide or tall image

Don't use it for:

- charts, diagrams or simple shapes that code or SVG can draw exactly
- resizing, cropping or converting a file, which a tool like ImageMagick does for free
- video or audio
- anything the user hasn't agreed to pay for. Each image is billed to their OpenRouter account, usually $0.03 to $0.05 at 1K

Call it from the shell: \`imgeneer gen - -o out.png\` with the prompt on stdin. stdout is the saved path. It is a command line tool, so there is no HTTP API or MCP server to connect to.

${MODELS.map((m) => `- \`${m.name}\`: ${m.title}. ${m.summary}.`).join("\n")}`;
