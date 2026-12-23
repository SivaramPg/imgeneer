---
name: imgeneer
description: Generate and edit images from the command line with the imgeneer CLI (GPT Image 2.6 and Nano Banana 3 through OpenRouter). Use when the user asks to create, draw, design or edit an image, logo, mascot, icon, banner, hero or background image, illustration, social share image, or animated gif, or to change an existing picture.
license: MIT
compatibility: Needs the imgeneer CLI (Node 22.18+), network access and an OpenRouter login. Each image costs money.
---

# imgeneer

One command makes an image and prints the saved path. Each image is billed to the user's OpenRouter account, usually $0.03 to $0.05 at 1K, so make one good request rather than several guesses.

## Before the first image

Run `imgeneer --version`. If it is missing, ask the user before installing it with `npm install -g imgeneer`.

If a command exits with code 3, ask the user to run `imgeneer auth login` in their own terminal. You cannot complete the login, and you should never ask for the key in chat.

## Generate

Send the prompt through stdin with a quoted `'EOF'`, so the shell leaves `$`, backticks and quotes alone:

```bash
imgeneer gen - -m flare -r 16:9 -o assets/hero.png <<'EOF'
Layered paper-cut hills at dawn, deep teal fading to burnt orange, calm empty space in the center, no text
EOF
```

stdout is the saved path. Add `--json` for `{files, model, cost, id}`. Existing files are never overwritten without `--force`.

## Choose a model

| Model | Use it for |
|---|---|
| `flare` (default) | Most images, drafts, mascots, icons |
| `sunburst` | Readable text, dense layouts, precise edits |
| `nano` | Ratios up to 8:1 or 1:8, sizes up to 8K |

## Common options

- `-r` ratio, such as `1:1`, `16:9`, `9:16`, `3:1`, `21:9`
- `-s` size: `1k` (default), `2k`, `4k`, and `8k` on `nano`. Larger costs more: about $0.12 for 4K and $0.35 for 8K on `nano`.
- `-q` quality, on `flare` and `sunburst`: `low` for drafts, `medium` (default), `high` for finals
- `--background transparent` for logos, mascots and icons
- `--ref <path>` to edit an image or keep a character or style. Repeatable.
- `--format gif --frames 8 --delay 150` for an animation, on `flare` and `sunburst`

Run `imgeneer models <name>` for everything a model accepts. Unsupported options fail before anything is billed, and the error lists valid values. `--dry-run` checks a request for free.

## Edit an image

```bash
imgeneer gen "Make the overalls red. Keep everything else the same." --ref fox.png --background transparent -o fox-red.png
```

- Say what changes and what stays the same.
- To keep a transparent background, pass `--background transparent` even when the reference already has one.
- For a set of matching images, pass the same reference every time.

## Write the prompt

Name the subject, style, colors, composition and what to leave out. Put exact wording in quotes: `a heading that reads exactly "Open late"`. Match the colors and style already used in the project.

## After generating

Use the printed path, not the one you asked for: `nano` chooses its own file type, so the extension can change. Look at the image if you can before using it, and tell the user the path and cost.

## Exit codes

| Code | Meaning | What to do |
|---|---|---|
| 1 | Generation or network failure | Retry once, then report it |
| 2 | Bad input | Fix it using the values in the error |
| 3 | Not logged in, or key rejected | Ask the user to run `imgeneer auth login` |
| 4 | Out of credits, or over the key's limit | Tell the user and stop |
| 5 | Blocked by moderation | Reword the prompt; do not resend it |
