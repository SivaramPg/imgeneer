# Contributing

Bug reports, fixes and new models are welcome. For a new option, provider or command, open an issue first so we can agree on the shape before you write it.

## Set up

You need Node 22.18 or newer.

```bash
npm install
npm test
npm run dev -- gen "a fox" --dry-run
```

The tests run against a local mock, so they're free and need no API key. **`gen` without `--dry-run` makes a real image and bills your own OpenRouter account.** Never put an API key in code, a test, a log or a screenshot.

## Before you open a pull request

- `npm run typecheck` and `npm test` pass.
- If you touched `website/`, `npm run check` and `npm test` pass there too.
- New behavior has a test.
- The change does one thing.

CI runs the same checks. You can use a coding agent, but read and understand what it wrote before you send it.

## Where things are

[AGENTS.md](AGENTS.md) explains how the code fits together, how to add a model or an option, and the rules that callers rely on, such as exit codes and what goes to stdout. Changing one of those is a breaking change, so ask first.

Your contribution is released under the [MIT license](LICENSE).
