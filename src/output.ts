import { randomBytes } from "node:crypto";
import { accessSync, constants, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { usage } from "./errors.ts";
import type { GeneratedImage } from "./provider.ts";
import { formatFromPath, type Resolved } from "./request.ts";

export type OutputPlan = { dir: string; stem: string; extension: string; count: number; force: boolean };

const isDirectory = (path: string) => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;

const slug = (prompt: string) =>
  prompt.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-+|-+$/g, "") || "image";

export function planOutput(r: Resolved, defaultDir = ".", force = false): OutputPlan {
  const shared = { count: r.count, force };
  const extension = r.format === "jpeg" ? "jpg" : r.format ?? "png";
  if (!r.out || /[/\\]$/.test(r.out) || isDirectory(r.out)) {
    // The random suffix keeps parallel runs from colliding.
    return { ...shared, dir: r.out ?? defaultDir, stem: `${slug(r.prompt)}-${randomBytes(3).toString("hex")}`, extension };
  }
  const typed = formatFromPath(r.out) ? r.out.slice(r.out.lastIndexOf(".") + 1) : undefined;
  const name = basename(r.out);
  return {
    ...shared, dir: dirname(r.out), stem: typed ? name.slice(0, -typed.length - 1) : name, extension: typed ?? extension,
  };
}

export const plannedPaths = (plan: OutputPlan): string[] =>
  Array.from({ length: plan.count }, (_, i) =>
    join(plan.dir, `${plan.stem}${plan.count > 1 ? `-${i + 1}` : ""}.${plan.extension}`));

/** Fail before spending money when the result could not be saved. */
export function checkOutput(plan: OutputPlan): void {
  const taken = plannedPaths(plan).find((path) => existsSync(path));
  if (taken && !plan.force) throw usage(`${taken} already exists`, "Choose another --out, or pass --force to overwrite");
  try {
    mkdirSync(plan.dir, { recursive: true });
    accessSync(plan.dir, constants.W_OK);
  } catch (error) {
    throw usage(`Cannot write to ${plan.dir}: ${(error as NodeJS.ErrnoException).code ?? "unknown error"}`);
  }
}

/**
 * Save paid-for images. The extension follows the actual bytes, a name that got taken meanwhile
 * gets a suffix, and an unwritable folder falls back to the temp folder.
 */
export function saveImages(plan: OutputPlan, images: GeneratedImage[]): string[] {
  const canonical = (ext: string) => (ext.toLowerCase() === "jpeg" ? "jpg" : ext.toLowerCase());
  return images.map((image, i) => {
    const extension = canonical(plan.extension) === image.extension ? plan.extension : image.extension;
    const stem = `${plan.stem}${plan.count > 1 || images.length > 1 ? `-${i + 1}` : ""}`;
    const suffix = randomBytes(3).toString("hex");
    const requested = plannedPaths(plan)[i];
    const target = join(plan.dir, `${stem}.${extension}`);
    const attempts: [string, boolean][] = [
      // --force covers only the paths that were checked, not a name we had to change.
      [target, plan.force && target === requested],
      [join(plan.dir, `${stem}-${suffix}.${extension}`), false],
      [join(tmpdir(), `${stem}-${suffix}.${extension}`), false],
    ];
    let failure: unknown;
    for (const [path, overwrite] of attempts) {
      try {
        writeFileSync(path, image.bytes, { flag: overwrite ? "w" : "wx" });
        return path;
      } catch (error) {
        failure = error;
      }
    }
    throw failure;
  });
}
