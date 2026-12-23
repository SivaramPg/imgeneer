import { DEFAULT_MODEL, MODELS, describeValues, type Model, type OptionName } from "./models.ts";

export const ROOT_HELP = `imgeneer: generate and edit images from the command line

  imgeneer gen "<prompt>"     Generate; prints the saved path (imgeneer gen --help)
  imgeneer models [name]      List models, or one model's options
  imgeneer providers          List providers
  imgeneer auth               login | status | logout
  imgeneer config             get [key] | set <key> <value> | unset <key> | path

Run with no arguments in a terminal for interactive mode.
Exit codes: 0 ok, 1 failed, 2 bad input, 3 auth, 4 credits or limit, 5 blocked by moderation`;

export const AUTH_HELP = `imgeneer auth login          Log in with your browser and create a key
imgeneer auth login --paste  Same, for SSH: open the URL anywhere, paste the code
imgeneer auth login --key -  Read an existing key from stdin
imgeneer auth status         Show and check the current key
imgeneer auth logout         Delete the stored key

OPENROUTER_API_KEY overrides the stored key.`;

export const CONFIG_HELP = `imgeneer config get [key]
imgeneer config set <key> <value>
imgeneer config unset <key>
imgeneer config path

Defaults you can set: model, size, ratio, quality, format, dir (output folder)`;

/** Merge the models' tables into one list, noting where they differ. */
function optionLines(): string {
  const names = [...new Set(MODELS.flatMap((m) => Object.keys(m.options)))] as OptionName[];
  const short: Partial<Record<OptionName, string>> = { size: "-s", ratio: "-r", quality: "-q", count: "-n" };
  return names.map((name) => {
    const groups = new Map<string, string[]>();
    for (const m of MODELS) {
      const spec = m.options[name];
      if (!spec) continue;
      const text = describeValues(spec) + (spec.default !== undefined ? ` (default ${spec.default})` : "");
      groups.set(text, [...(groups.get(text) ?? []), m.name]);
    }
    const values = [...groups].map(([text, models]) =>
      models.length === MODELS.length ? text : `${models.join(",")}: ${text}`).join("; ");
    return `  ${(short[name] ? `${short[name]}, ` : "    ")}--${name.padEnd(12)}${values}`;
  }).join("\n");
}

export const genHelp = () => `imgeneer gen "<prompt>" [options]
imgeneer gen - <<'EOF'        Prompt from stdin; safe for $, \`, ! and quotes
imgeneer gen --input <file|-> JSON with the same option names plus "prompt"; flags override it

  -m, --model       ${MODELS.map((m) => m.name).join("|")} (default ${DEFAULT_MODEL})
  -o, --out         File or folder/. An extension sets the format
${optionLines()}
      --force       Overwrite existing files
      --dry-run     Validate and print the request; sends nothing, costs nothing
      --json        Print {files, model, cost, id}; errors become JSON on stderr
      --no-input    Never prompt (automatic outside a terminal)

What each option does: imgeneer models <name>`;

export const modelList = () => MODELS.map((m) => `${m.name.padEnd(10)}${m.summary}  [${m.id}]`).join("\n")
  + "\n\nOptions: imgeneer models <name>";

export const modelDetail = (m: Model) => `${m.name}: ${m.title} [${m.id}]\n${m.summary}\n\n`
  + Object.entries(m.options).map(([name, spec]) => {
    const fallback = spec.default !== undefined ? ` (default ${spec.default})` : "";
    return `${name.padEnd(12)}${spec.description}\n${" ".repeat(12)}${describeValues(spec)}${fallback}`;
  }).join("\n");
