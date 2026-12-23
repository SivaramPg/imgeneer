import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { usage } from "./errors.ts";
import { MODELS } from "./models.ts";
import { parseSchema } from "./request.ts";

/** Every value any model accepts, so a typo in the config fails when it is set. */
const oneOf = (name: "size" | "ratio" | "quality" | "format") => {
  const values = new Set(MODELS.flatMap((m) => {
    const spec = m.options[name];
    return spec?.type === "enum" ? spec.values : [];
  }));
  return z.enum([...values] as [string, ...string[]]).optional();
};

export const ConfigSchema = z.strictObject({
  model: z.enum(MODELS.map((m) => m.name)).optional(),
  size: oneOf("size"),
  ratio: oneOf("ratio"),
  quality: oneOf("quality"),
  format: oneOf("format"),
  dir: z.string().min(1).optional(),
});
export type Config = z.infer<typeof ConfigSchema>;

const AuthSchema = z.object({ openrouter: z.string().min(1).optional() });
export type Auth = z.infer<typeof AuthSchema>;

export function configDir(): string {
  if (process.env.IMGENEER_CONFIG_DIR) return process.env.IMGENEER_CONFIG_DIR;
  const base = process.env.XDG_CONFIG_HOME
    || (process.platform === "win32" && process.env.APPDATA)
    || join(homedir(), ".config");
  return join(base, "imgeneer");
}
export const configPath = () => join(configDir(), "config.json");
export const authPath = () => join(configDir(), "auth.json");

function readJson<T>(path: string, schema: z.ZodType<T>, empty: T): T {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return empty;
    throw usage(`Cannot read ${path}: ${(error as Error).message}`);
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // The parser's message can quote the file, which may hold a key.
    throw usage(`${path} is not valid JSON`, "Fix or delete the file");
  }
  return parseSchema(schema, json, path);
}

/** Write to a temporary file and rename it, so an interrupted write cannot corrupt the original. */
function writeJson(path: string, value: unknown): void {
  mkdirSync(configDir(), { recursive: true, mode: 0o700 });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  renameSync(temporary, path);
}

export const readConfig = () => readJson<Config>(configPath(), ConfigSchema, {});
export const writeConfig = (config: Config) => writeJson(configPath(), config);
export const readAuth = () => readJson<Auth>(authPath(), AuthSchema, {});
export const writeAuth = (auth: Auth) => writeJson(authPath(), auth);
export const deleteAuth = () => rmSync(authPath(), { force: true });

export function getKey(): { key: string; source: "environment" | "file" } | undefined {
  const fromEnv = process.env.OPENROUTER_API_KEY?.trim();
  if (fromEnv) return { key: fromEnv, source: "environment" };
  const stored = readAuth().openrouter;
  return stored ? { key: stored, source: "file" } : undefined;
}
