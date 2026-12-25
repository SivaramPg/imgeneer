# imgeneer

A CLI that generates and edits images through OpenRouter, built to be called by coding agents. This repo holds the CLI (`src/`), its agent skill (`skills/imgeneer/`) and the docs site (`website/`).

## Commands

Run from the repo root:

| Command | Does |
|---|---|
| `npm run dev -- <args>` | Run the CLI from source |
| `npm run typecheck` | Type-check |
| `npm test` | Run the tests against a local mock; free |
| `CLI=dist/cli.mjs npm test` | Run the same tests against the build |
| `npm run build` | Bundle to `dist/` and collect dependency licenses |
| `npm run check:models` | Compare our model tables with OpenRouter's live catalog |

Run from `website/`:

| Command | Does |
|---|---|
| `npm run dev` | Serve at http://localhost:4321 |
| `npx astro check` | Type-check |
| `npm test` | Build the site, then check its pages and `worker.js` |
| `npm run deploy` | Build and publish to https://imgeneer.sivaram.dev |

## Ask first

- **Real images cost money.** `gen` without `--dry-run`, and both demo tapes, bill the owner's OpenRouter account. Use `--dry-run` or the tests otherwise.
- **Publishing is public.** Ask before `npm publish`, `npm run deploy`, a GitHub release or a push.
- **Logins belong to the owner.** Never ask for, print or commit an API key. Logging in to OpenRouter or npm is theirs to do.

## How the code fits together

- `src/models.ts` is the source of truth for models and options. Validation, `--help`, `imgeneer models`, interactive mode and the site's models page all read it.
- `src/request.ts` checks a request and fills in defaults. Everything that can fail must fail here or in `src/output.ts`, before anything is sent.
- `src/provider.ts` is the interface a provider implements. `src/openrouter.ts` is the only one, registered in `src/providers.ts`.
- `src/interactive.ts` holds all prompts. It is imported only when a person is at the terminal.

## Rules to keep

These are what callers rely on. Changing one is a breaking change.

- stdout holds only saved paths, or one JSON value with `--json`. Everything else goes to stderr.
- Exit codes in `src/errors.ts` are never renumbered.
- Never prompt or open a browser unless a person is at a terminal. Coding agents and CI count as automated even with a TTY.
- JSON is indented in a terminal and one line otherwise, to save agents tokens.
- Never overwrite a file without `--force`. Once an image is paid for, always save it somewhere.
- Retry only rejections that happen before generation, so nothing is billed twice.
- Strip control characters from remote text before printing it.

## Model quirks

- GPT Image ignores `resolution`. Tiers above 1k are converted to exact pixels, and pixels are never sent together with a ratio.
- GPT Image returns no partial previews, so there is no streaming option.
- `nano` makes one image per call and picks its own file type, so the saved extension can differ from the requested one.
- Transparent PNGs keep hidden colors under clear pixels, and models paint them back in. `src/png.ts` cleans the uploaded copy of each reference.
- OpenRouter's catalog omits pixel sizes, gif frames, markup and passthrough values. Check those by hand in the OpenAI and OpenRouter docs.

## Common changes

**Add or change a model:** edit `src/models.ts`, then run `npm test` and `npm run check:models`. Update the model tables in `README.md` and `skills/imgeneer/SKILL.md`, and the icon in `website/src/pages/index.astro`.

**Add an option:** add it to `src/models.ts`, `RequestSchema` and `OPTION_NAMES` in `src/request.ts`, `genOptions` in `src/cli.ts`, and `buildBody` in `src/openrouter.ts`. Add a test.

**Edit the docs:** pages are Markdown in `website/src/content/docs/`. Two code blocks are swapped at build time: `npm install -g imgeneer` becomes the package manager picker, and `SETUP_PROMPT` becomes the agent prompt from `website/src/setup-prompt.ts`. Check pages in light and dark, and at phone width.

**Re-record the demos** (needs [VHS](https://github.com/charmbracelet/vhs); each makes one real image, about $0.04):

```bash
npm run build && vhs demo.tape
npm run build && vhs demo-interactive.tape
```

The docs quote the time and cost of each run and show its image and a poster frame. Update those too, in `README.md`, `website/src/content/docs/start.md`, `assets/` and `website/public/`.

**Replace a video on the site:** the two recordings and the homepage's launch video play from a public Tigris bucket, because the site's host can't send part of a file and some versions of Safari need that. Uploading is the owner's to do. The tapes write their mp4 files to `/tmp`. Browsers keep a video for an hour, so give a changed one a new name and update its link in `start.md` or `website/src/site.ts`.

## Pull requests and CI

CI in `.github/workflows/ci.yml` runs the type checks, tests and builds on every push and pull request. Pull requests into `main` must pass it; the owner can push directly. Actions are pinned to a commit, and Dependabot updates them. If you rename a CI job, update the required checks in the `main` ruleset on GitHub too.

## Release

The npm package, git tag and GitHub release must all come from the same commit.

1. Start on a clean, pushed `main`. Run `npm run check:models`.
2. Bump the version, which also commits and tags it: `npm version patch` (or `minor`, `major`).
3. The owner runs `npm publish` and approves it in the browser. It type-checks, tests and builds first.
4. Wait until `npm view imgeneer version` shows the new version. Processing can take a few minutes.
5. Push the commit and tag: `git push --follow-tags`.
6. Create the GitHub release: `gh release create v<version> --verify-tag --title v<version> --notes-file <file>`. Say what changed for users.
7. Run `npm run deploy` from `website/` if the docs or model tables changed.

Then check the result: install the new version into a temporary folder with `npm install -g --prefix <folder> imgeneer@latest`, and run `imgeneer --version` from it.

## Deploy the website

`npm run deploy` uses the Cloudflare CLI (`cf`) and `website/cloudflare.config.ts`, which also manages the domain. `website/scripts/package.ts` puts the built site and `worker.js` together first. Pages can return errors for a few seconds while a deployment spreads, so check again before investigating.

`website/worker.js` runs only for the homepage and missing pages. It returns Markdown to clients that send `Accept: text/markdown`, and HTML to everyone else. Those requests count toward Cloudflare's daily limit for Workers; all other files are free. The tests use a stand-in for Cloudflare, so check both pages with `curl` after a deploy.

A new page needs a line in `website/src/pages/sitemap.xml.ts`. What agents are told about when to use imgeneer is in `website/src/when-to-use.ts`.

After a deploy, `website/scripts/indexnow.ts` tells Bing and other IndexNow search engines about pages changed in the last 7 days. The dates come from git, so commit content before deploying. Its key is public, and must match the `.txt` file in `website/public`.

The skill is installed straight from `main` on GitHub, so a pushed change to `skills/imgeneer/SKILL.md` is live at once. Don't describe a feature there before it is on npm.

## Writing

Use plain, short sentences in docs, help and errors. An error says what is wrong and lists what is allowed. Keep `--help` compact, because agents pay for every token of it.
