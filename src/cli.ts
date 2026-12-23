#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { text } from "node:stream/consumers";
import { parseArgs, type ParseArgsConfig } from "node:util";
import pkg from "../package.json" with { type: "json" };
import { ConfigSchema, authPath, configPath, deleteAuth, getKey, readConfig, writeConfig, type Config } from "./config.ts";
import { Cancelled, CliError, EXIT, clean, usage } from "./errors.ts";
import { AUTH_HELP, CONFIG_HELP, ROOT_HELP, genHelp, modelDetail, modelList } from "./help.ts";
import { MODELS, findModel } from "./models.ts";
import { checkOutput, planOutput, plannedPaths, saveImages } from "./output.ts";
import { PROVIDERS } from "./providers.ts";
import { RequestSchema, parseSchema, resolve, type GenRequest } from "./request.ts";

const print = (line: string): void => void process.stdout.write(`${line}\n`);
const note = (line: string): void => void process.stderr.write(`${line}\n`);

/** Coding agents sometimes attach a pseudo-terminal, so a TTY alone does not mean a person is there. */
const automated = ["CI", "CLAUDECODE", "AI_AGENT", "AGENT"].some((name) => process.env[name]);

/** Indented for a person at a terminal. One line when piped or run by an agent, which saves tokens. */
const formatJson = (value: unknown, stream: NodeJS.WriteStream) =>
  JSON.stringify(value, null, stream.isTTY && !automated ? 2 : 0);
const printJson = (value: unknown) => print(formatJson(value, process.stdout));

const isInteractive = (flags: { json?: unknown; "no-input"?: unknown } = {}) =>
  Boolean(process.stdin.isTTY && process.stderr.isTTY) && !automated && !flags.json && !flags["no-input"];

function parse<T extends NonNullable<ParseArgsConfig["options"]>>(args: string[], options: T) {
  try {
    return parseArgs({ args, options, allowPositionals: true, strict: true });
  } catch (error) {
    throw usage((error as Error).message.split(". ")[0]!, "See --help");
  }
}

const common = { help: { type: "boolean", short: "h" }, json: { type: "boolean" } } as const;

const genOptions = {
  ...common,
  model: { type: "string", short: "m" },
  out: { type: "string", short: "o" },
  size: { type: "string", short: "s" },
  ratio: { type: "string", short: "r" },
  quality: { type: "string", short: "q" },
  count: { type: "string", short: "n" },
  format: { type: "string" },
  background: { type: "string" },
  compression: { type: "string" },
  ref: { type: "string", multiple: true },
  markup: { type: "string" },
  complexity: { type: "string" },
  moderation: { type: "string" },
  frames: { type: "string" },
  delay: { type: "string" },
  input: { type: "string" },
  force: { type: "boolean" },
  "dry-run": { type: "boolean" },
  "no-input": { type: "boolean" },
} as const;

const INTEGER_FLAGS = ["count", "compression", "frames", "delay"] as const;

async function readInput(source: string): Promise<GenRequest> {
  const label = source === "-" ? "stdin" : source;
  let raw: string;
  try {
    raw = source === "-" ? await text(process.stdin) : readFileSync(source, "utf8");
  } catch (error) {
    throw usage(`Cannot read ${label}: ${(error as NodeJS.ErrnoException).code ?? "unknown error"}`);
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    throw usage(`${label} is not valid JSON: ${(error as Error).message}`);
  }
  return parseSchema(RequestSchema, json, label);
}

async function gen(args: string[]): Promise<void> {
  const { values: flags, positionals } = parse(args, genOptions);
  if (flags.help) return print(genHelp());
  if (positionals.length > 1) throw usage("The prompt must be one quoted argument", 'imgeneer gen "a red fox"');
  if (positionals[0] === "-" && flags.input === "-") throw usage("Only one of the prompt and --input can read stdin");

  const { help: _h, json: _j, input, force: _f, "dry-run": _d, "no-input": _n, ...given } = flags;
  const fromFlags: Record<string, unknown> = { ...given };
  for (const name of INTEGER_FLAGS) {
    const value = given[name];
    if (value === undefined) continue;
    if (!/^\d+$/.test(value)) throw usage(`--${name} must be a whole number, got "${value}"`);
    fromFlags[name] = Number(value);
  }
  const request: GenRequest = {
    ...(input !== undefined ? await readInput(input) : {}),
    ...parseSchema(RequestSchema, fromFlags, "options"),
  };
  if (positionals[0] !== undefined) {
    request.prompt = positionals[0] === "-" ? await text(process.stdin) : positionals[0];
  }

  const interactive = isInteractive(flags);
  if (request.prompt === undefined && interactive) {
    request.prompt = await (await import("./interactive.ts")).askPrompt();
  }
  await run(request, { ...flags, interactive });
}

type RunFlags = { json?: boolean; force?: boolean; "dry-run"?: boolean; interactive: boolean };

async function run(request: GenRequest, flags: RunFlags): Promise<void> {
  const { dir, ...defaults } = readConfig();
  const resolved = resolve(request, defaults);
  const provider = PROVIDERS[resolved.model.provider];
  const plan = planOutput(resolved, dir, flags.force);
  const body = await provider.buildBody(resolved);

  if (flags["dry-run"]) {
    const text = JSON.stringify({ files: plannedPaths(plan), request: body },
      (_, v) => (typeof v === "string" && v.startsWith("data:") ? `${v.slice(0, 32)}... (${v.length} chars)` : v));
    return printJson(JSON.parse(text));
  }

  checkOutput(plan);
  let credentials = getKey();
  if (!credentials && flags.interactive) {
    await (await import("./interactive.ts")).login();
    credentials = getKey();
  }
  if (!credentials) {
    throw new CliError("auth", "Not logged in", "Ask the user to run: imgeneer auth login (or set OPENROUTER_API_KEY)");
  }

  const started = performance.now();
  const progress = flags.interactive
    ? (await import("./interactive.ts")).startProgress(`Generating with ${resolved.model.title}`)
    : undefined;
  let result;
  try {
    result = await provider.generate(body, credentials.key, (seconds) => {
      if (progress) progress.message(`Rate limited, retrying in ${seconds}s`);
      else if (!flags.json) note(`Rate limited, retrying in ${seconds}s`);
    });
  } catch (error) {
    progress?.error("Generation failed");
    throw error;
  }
  progress?.stop("Done");

  const files = saveImages(plan, result.images);
  if (flags.json) {
    return printJson({ files, model: resolved.model.name, cost: result.cost ?? null, id: result.id ?? null });
  }
  files.forEach((file) => print(file));
  const cost = result.cost === undefined ? "cost unknown" : `$${result.cost.toFixed(4)}`;
  const fewer = files.length < resolved.count ? `, ${files.length} of ${resolved.count} images returned` : "";
  note(`${resolved.model.name}, ${cost}, ${Math.round((performance.now() - started) / 1000)}s${fewer}`);
}

function models(args: string[]): void {
  const { values, positionals } = parse(args, common);
  if (values.help) return print("imgeneer models [name] [--json]");
  if (positionals.length > 1) throw usage("Give one model name");
  if (!positionals[0]) {
    return values.json
      ? printJson(MODELS.map(({ name, id, provider, summary }) => ({ name, id, provider, summary })))
      : print(modelList());
  }
  const model = findModel(positionals[0]);
  if (!model) throw usage(`Unknown model "${positionals[0]}"`, `Use one of: ${MODELS.map((m) => m.name).join(", ")}`);
  if (!values.json) return print(modelDetail(model));
  const { name, id, provider, summary, options } = model;
  printJson({ name, id, provider, summary, options });
}

function providers(args: string[]): void {
  const { values } = parse(args, common);
  const list = Object.values(PROVIDERS).map(({ name, title }) => ({
    name, title, models: MODELS.filter((m) => m.provider === name).map((m) => m.name),
  }));
  if (values.json) return printJson(list);
  list.forEach((p) => print(`${p.name}  ${p.models.join(", ")}`));
}

async function auth(args: string[]): Promise<void> {
  const { values, positionals } = parse(args, {
    ...common, key: { type: "string" }, paste: { type: "boolean" }, "no-input": { type: "boolean" },
  });
  const action = positionals[0];
  if (values.help || !action) return print(AUTH_HELP);

  if (action === "login") {
    if (values.key !== undefined) {
      if (values.key !== "-") {
        throw usage("Keys on the command line end up in shell history", "Pipe it instead: imgeneer auth login --key -");
      }
      await (await import("./interactive.ts")).saveKey(await text(process.stdin));
      note(`Key saved to ${authPath()}`);
    } else {
      if (!isInteractive(values)) {
        throw new CliError("auth", "Login needs a person at a terminal", "Ask the user to run: imgeneer auth login");
      }
      await (await import("./interactive.ts")).login(values.paste ? "paste" : undefined);
    }
    if (process.env.OPENROUTER_API_KEY) note("OPENROUTER_API_KEY is set and overrides the stored key");
    return;
  }
  if (action === "logout") {
    deleteAuth();
    return note("Stored key deleted. To revoke it as well: https://openrouter.ai/keys");
  }
  if (action === "status") {
    const credentials = getKey();
    if (!credentials) throw new CliError("auth", "Not logged in", "Run: imgeneer auth login");
    const info = await PROVIDERS.openrouter.checkKey(credentials.key);
    if (values.json) {
      return printJson({ provider: "openrouter", source: credentials.source, limitRemaining: info.limitRemaining ?? null });
    }
    const limit = typeof info.limitRemaining === "number" ? `$${info.limitRemaining.toFixed(2)} left on this key` : "no key limit";
    return print(`openrouter: key valid, from ${credentials.source}, ${limit}`);
  }
  throw usage(`Unknown auth command "${action}"`, "Use login, status or logout");
}

function config(args: string[]): void {
  const { values, positionals: [action, key, value, ...extra] } = parse(args, common);
  if (values.help || !action) return print(CONFIG_HELP);
  if (action === "path") return print(configPath());

  const keys = Object.keys(ConfigSchema.shape);
  if (key !== undefined && !keys.includes(key)) throw usage(`Unknown setting "${key}"`, `Use one of: ${keys.join(", ")}`);
  const current = readConfig();
  if (action === "get") {
    if (!key) return printJson(current);
    const found = current[key as keyof Config];
    if (values.json) return printJson(found ?? null);
    return found === undefined ? note(`${key} is not set`) : print(found);
  }
  if (action === "set") {
    if (!key || value === undefined || extra.length) throw usage("Use: imgeneer config set <key> <value>");
    return writeConfig(parseSchema(ConfigSchema, { ...current, [key]: value }, "setting"));
  }
  if (action === "unset") {
    if (!key) throw usage("Use: imgeneer config unset <key>");
    delete current[key as keyof Config];
    return writeConfig(current);
  }
  throw usage(`Unknown config command "${action}"`, "Use get, set, unset or path");
}

async function main([command, ...args]: string[]): Promise<void> {
  switch (command) {
    case undefined: {
      if (!isInteractive()) return print(ROOT_HELP);
      const { askRequest } = await import("./interactive.ts");
      const { dir: _, ...defaults } = readConfig();
      return run(await askRequest(defaults), { interactive: true });
    }
    case "gen": return gen(args);
    case "models": return models(args);
    case "providers": return providers(args);
    case "auth": return auth(args);
    case "config": return config(args);
    case "help": case "--help": case "-h": return print(ROOT_HELP);
    case "--version": case "-v": return print(pkg.version);
    default: throw usage(`Unknown command "${command}"`, 'To generate: imgeneer gen "<prompt>"');
  }
}

// A reader such as `head` may close the pipe early.
process.stdout.on("error", (error: NodeJS.ErrnoException) => process.exit(error.code === "EPIPE" ? 0 : 1));

const argv = process.argv.slice(2);
try {
  await main(argv);
} catch (error) {
  if (error instanceof Cancelled) {
    note("Cancelled");
    process.exit(130);
  }
  const known = error instanceof CliError ? error : new CliError("failed", (error as Error).message);
  const message = clean(known.message);
  if (argv.includes("--json")) {
    note(formatJson({ error: { kind: known.kind, message, hint: known.hint } }, process.stderr));
  } else {
    note(`error: ${message}${known.hint ? `\n${known.hint}` : ""}`);
  }
  process.exitCode = EXIT[known.kind];
}
