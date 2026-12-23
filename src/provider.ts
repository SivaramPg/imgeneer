import type { Resolved } from "./request.ts";

export type GeneratedImage = { bytes: Buffer; extension: string };
export type Generation = { images: GeneratedImage[]; cost?: number; id?: string };

/** Implement this and register it in `providers.ts` to add a provider. */
export type Provider = {
  name: string;
  title: string;
  /** The request body, without sending it. Used by `--dry-run`. */
  buildBody(request: Resolved): Promise<Record<string, unknown>>;
  generate(body: Record<string, unknown>, key: string, onRetry?: (seconds: number) => void): Promise<Generation>;
  checkKey(key: string): Promise<KeyInfo>;
};

export type KeyInfo = { label?: string; limitRemaining?: number | null };
