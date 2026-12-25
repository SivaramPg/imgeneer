![imgeneer: a fox engineer in teal overalls holding a paintbrush](assets/banner.png)

# imgeneer

An image generation CLI built for agents, and pleasant for people. It runs GPT Image 2.6 (Sunburst and Flare) and Nano Banana 3 through [OpenRouter](https://openrouter.ai). See the [docs and examples](https://imgeneer.sivaram.dev).

```bash
npm install -g imgeneer
imgeneer auth login
imgeneer gen "a fox mascot, flat vector style" --background transparent -o fox.png
```

Needs Node 22.18 or newer. You can also install it with `pnpm add -g imgeneer`, `bun add -g imgeneer` or `yarn global add imgeneer` (Yarn 1).

![Terminal recording: listing the models, then generating panda.png in 9 seconds for $0.0435](assets/demo.gif)

The image from that run:

<img src="assets/panda.webp" alt="A red panda reading a blueprint, in flat vector style" width="280">

### Interactive mode

Run `imgeneer` with no arguments and answer a few questions:

![Terminal recording: interactive mode asks for each option, then saves otter.png in 9 seconds for $0.0435](assets/demo-interactive.gif)

<img src="assets/otter.webp" alt="The image from that run: an otter astronaut waving, in flat vector style" width="280">

## Models

| Name | Best for |
|---|---|
| `flare` (default) | Fast drafts and iteration |
| `sunburst` | Text, dense layouts, precise edits |
| `nano` | Up to 8K, very wide or tall banners |

`imgeneer models <name>` lists every option a model accepts, with a short description.

## Examples

```bash
# A wide banner
imgeneer gen "misty mountains at dawn, muted teal" -m nano -r 21:9 -s 4k -o banner.png

# Edit an image
imgeneer gen "make the scarf red" --ref fox.png --background transparent --complexity low -o fox-red.png

# Animated gif
imgeneer gen "the fox waves, plain cream background" --ref fox.png --format gif --frames 8 -o wave.gif

# See the exact request without sending it
imgeneer gen "a fox" -s 2k -r 16:9 --dry-run
```

## For agents

Add the skill, and your agent will know when and how to use imgeneer:

```bash
npx skills add SivaramPg/imgeneer
```

Or copy the [setup prompt](https://imgeneer.sivaram.dev/docs/agents/), which also installs the CLI and checks your login.


- stdout holds only the saved paths, one per line. `--json` returns `{files, model, cost, id}`.
- It never prompts or opens a browser unless a person is at a terminal.
- Everything is validated before any money is spent, and existing files are never overwritten without `--force`.
- `imgeneer gen --help` covers all options in one short page.

Shells expand `$`, backticks and `!` before imgeneer sees them. Send such prompts through stdin with a quoted `'EOF'`:

```bash
imgeneer gen - -o sign.png <<'EOF'
A shop sign reading "Everything $5!"
EOF
```

Or send a whole request as JSON. Unknown keys are errors, and flags override the file:

```bash
imgeneer gen --input - <<'EOF'
{"prompt": "a paper-cut city", "model": "sunburst", "ratio": "16:9", "size": "2k", "out": "city.webp"}
EOF
```

| Exit code | Meaning |
|---|---|
| 0 | Success |
| 1 | Generation or network failure |
| 2 | Bad input |
| 3 | Not logged in, or the key was rejected |
| 4 | Out of credits, or over the key's limit |
| 5 | Blocked by moderation |

## Login and settings

`imgeneer auth login` opens OpenRouter in your browser and creates a key, with a $25 limit filled in that you can change there. Over SSH, use `imgeneer auth login --paste`. You can also set `OPENROUTER_API_KEY`, which takes priority.

Settings live in `~/.config/imgeneer/config.json`, which you can edit by hand or with `imgeneer config set model sunburst`. The key is kept apart, unencrypted, in `auth.json`, readable only by your user account.

## Development

```bash
npm install
npm run dev -- models
npm test
npm run check:models   # compare our model tables with OpenRouter's catalog
npm run build && vhs demo.tape   # re-record a demo (also demo-interactive.tape); makes one real image, about $0.04
```

To add a model, add an entry to [src/models.ts](src/models.ts); help, validation and interactive mode follow from it. To add a provider, implement `Provider` from [src/provider.ts](src/provider.ts) and register it in [src/providers.ts](src/providers.ts).

See [CONTRIBUTING.md](CONTRIBUTING.md) before you open a pull request, and [SECURITY.md](SECURITY.md) to report a security problem privately.

## License

MIT
