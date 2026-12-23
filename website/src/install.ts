/** The first entry is the default, and the block written in the Markdown docs. */
export const MANAGERS = [
  { id: "npm", command: "npm install -g imgeneer" },
  { id: "pnpm", command: "pnpm add -g imgeneer" },
  { id: "yarn", command: "yarn global add imgeneer" },
  { id: "bun", command: "bun add -g imgeneer" },
] as const;
