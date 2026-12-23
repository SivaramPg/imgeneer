import { openrouter } from "./openrouter.ts";
import type { Provider } from "./provider.ts";
import type { Model } from "./models.ts";

export const PROVIDERS: Record<Model["provider"], Provider> = { openrouter };
