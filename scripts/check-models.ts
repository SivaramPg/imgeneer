/** Compare the model tables with OpenRouter's live catalog. Exits 1 when they differ. */
import { MODELS, type OptionName } from "../src/models.ts";

type Descriptor = { type: string; values?: string[]; min?: number; max?: number };
const FIELDS: Record<string, OptionName> = {
  aspect_ratio: "ratio", quality: "quality", output_format: "format", background: "background",
  output_compression: "compression", n: "count", input_references: "ref", resolution: "size",
};

const response = await fetch("https://openrouter.ai/api/v1/images/models");
if (!response.ok) throw new Error(`OpenRouter returned HTTP ${response.status}`);
const { data } = await response.json() as { data: { id: string; supported_parameters: Record<string, Descriptor> }[] };

const problems: string[] = [];
for (const model of MODELS) {
  const live = data.find((m) => m.id === model.id)?.supported_parameters;
  if (!live) {
    problems.push(`${model.name}: ${model.id} is no longer listed`);
    continue;
  }
  for (const [field, remote] of Object.entries(live)) {
    const name = FIELDS[field];
    const local = name && model.options[name];
    if (field === "n" && remote.max === 1 && !local) continue;
    if (!local) problems.push(`${model.name}: new parameter ${field}`);
    else if (local.type === "enum") {
      const a = [...local.values].sort().join();
      const b = (remote.values ?? []).map((v) => v.toLowerCase()).sort().join();
      if (a !== b) problems.push(`${model.name}.${name}: ours ${a}, live ${b}`);
    } else if (local.max !== remote.max) problems.push(`${model.name}.${name}: ours max ${local.max}, live max ${remote.max}`);
  }
  for (const [field, name] of Object.entries(FIELDS)) {
    if (model.options[name] && !live[field] && !(name === "size" && model.sizing === "pixels")) {
      problems.push(`${model.name}: ${field} is no longer supported`);
    }
  }
}
console.log(problems.length ? problems.join("\n") : "Model tables match the live catalog");
process.exitCode = problems.length ? 1 : 0;
