/**
 * The single source of truth for what each model accepts.
 * Validation, `--help`, `imgeneer models` and interactive mode all read these tables.
 *
 * They are maintained by hand because OpenRouter's catalog omits pixel sizes, gif frames,
 * markup and the values of passthrough options. `npm run check:models` compares the rest.
 */
export type OptionSpec = {
  description: string;
  /** Used when nothing is set. Omitted when the provider's own default applies. */
  default?: string | number;
} & (
  | { type: "enum"; values: readonly string[]; pixels?: boolean }
  | { type: "integer"; min: number; max: number }
  | { type: "images"; max: number }
);

export type OptionName =
  | "size" | "ratio" | "quality" | "count" | "format" | "background" | "compression"
  | "ref" | "markup" | "complexity" | "moderation" | "frames" | "delay";

export type Model = {
  name: string;
  provider: "openrouter";
  id: string;
  title: string;
  summary: string;
  /** How a size tier is sent: as a named resolution, or converted to exact pixels. */
  sizing: "resolution" | "pixels";
  options: Partial<Record<OptionName, OptionSpec>>;
};

const background: OptionSpec = {
  type: "enum",
  values: ["auto", "transparent", "opaque"],
  description: "Background; use transparent for logos and mascots",
};

const refDescription = "Image to edit or follow: path or URL, repeatable; to keep a transparent background, also set background";

const gptOptions: Model["options"] = {
  size: {
    type: "enum", values: ["1k", "2k", "4k"], pixels: true, default: "1k",
    description: "Long edge about 1.5K, 2K or 4K px, or exact WxH (multiples of 16, edge <=3840, 0.66-8.29 MP)",
  },
  ratio: {
    type: "enum", default: "1:1",
    values: ["1:1", "3:2", "2:3", "4:3", "3:4", "5:4", "4:5", "16:9", "9:16", "2:1", "1:2", "21:9", "3:1", "1:3", "auto"],
    description: "Width:height; auto lets the model choose (1k only)",
  },
  quality: {
    type: "enum", values: ["low", "medium", "high", "xhigh", "max", "auto"], default: "medium",
    description: "Rendering quality; higher costs more, auto lets OpenAI set the cost",
  },
  count: { type: "integer", min: 1, max: 10, default: 1, description: "Number of images; each is billed" },
  format: {
    type: "enum", values: ["png", "jpeg", "webp", "gif"], default: "png",
    description: "File type; gif is animated",
  },
  background: { ...background, description: `${background.description} (png or webp only)` },
  compression: { type: "integer", min: 0, max: 100, description: "Compression level, jpeg or webp only" },
  ref: { type: "images", max: 16, description: refDescription },
  markup: {
    type: "images", max: 1,
    description: "Transparent PNG with drawn marks showing where to edit; same pixel size as the first ref",
  },
  complexity: {
    type: "enum", values: ["low", "medium", "high"],
    description: "Planning before rendering; model default high, low suits small edits",
  },
  moderation: { type: "enum", values: ["auto", "low"], description: "Content filter strictness" },
  frames: { type: "integer", min: 2, max: 16, description: "Animation frames, gif only (model default 9)" },
  delay: { type: "integer", min: 20, max: 2000, description: "Milliseconds per frame, gif only (model default 200)" },
};

export const MODELS: readonly Model[] = [
  {
    name: "flare", provider: "openrouter", id: "openai/gpt-image-2.6-flare", title: "GPT Image 2.6 Flare",
    summary: "Fast. Drafts and quick iteration", sizing: "pixels", options: gptOptions,
  },
  {
    name: "sunburst", provider: "openrouter", id: "openai/gpt-image-2.6-sunburst", title: "GPT Image 2.6 Sunburst",
    summary: "Detailed. Text, dense layouts, precise edits", sizing: "pixels", options: gptOptions,
  },
  {
    name: "nano", provider: "openrouter", id: "google/gemini-nano-banana-3", title: "Nano Banana 3",
    summary: "Up to 8K, very wide or tall banners, many refs", sizing: "resolution",
    options: {
      size: {
        type: "enum", values: ["1k", "2k", "4k", "8k"], default: "1k",
        description: "Resolution tier; larger costs more",
      },
      ratio: {
        type: "enum", default: "1:1",
        values: ["1:1", "3:2", "2:3", "4:3", "3:4", "5:4", "4:5", "16:9", "9:16", "21:9", "4:1", "1:4", "8:1", "1:8"],
        description: "Width:height",
      },
      background,
      ref: { type: "images", max: 14, description: refDescription },
    },
  },
];

export const DEFAULT_MODEL = "flare";

export const findModel = (nameOrId: string): Model | undefined =>
  MODELS.find((m) => m.name === nameOrId.toLowerCase() || m.id === nameOrId.toLowerCase());

export const describeValues = (spec: OptionSpec): string => {
  if (spec.type === "enum") return spec.values.join("|") + (spec.pixels ? "|WxH" : "");
  if (spec.type === "integer") return `${spec.min}-${spec.max}`;
  return `up to ${spec.max}`;
};
