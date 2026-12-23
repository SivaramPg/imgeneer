/** Exit codes are part of the public API. Agents branch on them, so never renumber. */
export const EXIT = { ok: 0, failed: 1, usage: 2, auth: 3, credits: 4, blocked: 5 } as const;
export type ErrorKind = Exclude<keyof typeof EXIT, "ok">;

export class CliError extends Error {
  readonly kind: ErrorKind;
  readonly hint: string | undefined;
  constructor(kind: ErrorKind, message: string, hint?: string) {
    super(message);
    this.kind = kind;
    this.hint = hint;
  }
}

/** The user pressed Ctrl-C or Escape at a prompt. */
export class Cancelled extends Error {}

export const usage = (message: string, hint?: string) => new CliError("usage", message, hint);

/** Remove control characters so remote text or a prompt cannot drive the terminal. */
export const clean = (text: string) =>
  text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "");
