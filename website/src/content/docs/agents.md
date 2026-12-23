---
title: Using it from an agent
description: How to call imgeneer from a coding agent or script in a single turn.
---

## Set it up with one prompt

Paste this into your coding agent. It installs imgeneer, adds the [agent skill](/SKILL.md) and checks that you're logged in.

```text
SETUP_PROMPT
```

You complete the browser login yourself, because an agent can't. Without a key, imgeneer exits with code 3 and tells the agent to ask you.

### Add only the skill

If imgeneer is already installed, this teaches your agent to use it:

```bash
npx skills add SivaramPg/imgeneer
```

### Without the skill

If your agent doesn't support skills, add this to its instructions file, such as `AGENTS.md` or `CLAUDE.md`:

```markdown
To create or edit images, use the `imgeneer` CLI. It costs money, so make one image at a time.
Run `imgeneer gen --help` for options and `imgeneer models <name>` for what each model accepts.
```

## Pass prompts safely

Your shell expands `$`, backticks and `!` before imgeneer sees them. Send the prompt through stdin with a quoted `'EOF'` and every character arrives as written.

```bash
imgeneer gen - -o sign.png <<'EOF'
A shop sign reading "Everything $5!"
EOF
```

## Send a request as JSON

Keys have the same names as the options, plus `prompt`. An unknown key is an error, and flags override the JSON.

```bash
imgeneer gen --input - --json <<'EOF'
{
  "prompt": "a paper-cut city at night",
  "model": "sunburst",
  "ratio": "16:9",
  "size": "2k",
  "ref": ["style.png"],
  "out": "city.webp"
}
EOF
```

## Read the result

By default stdout holds the saved paths, one per line. The model, cost and time go to stderr. With `--json`, stdout is one object:

```json
{
  "files": ["city.webp"],
  "model": "sunburst",
  "cost": 0.028,
  "id": "gen-img-..."
}
```

Errors go to stderr. With `--json` they look like this:

```json
{
  "error": {
    "kind": "usage",
    "message": "nano does not support quality",
    "hint": "Models that do: flare, sunburst"
  }
}
```

A terminal shows JSON indented like this. When the output is piped or an agent is running imgeneer, it arrives on one line to save tokens.

## Exit codes

| Code | Meaning | What to do |
|---|---|---|
| 0 | Success | Use the printed path |
| 1 | Generation or network failure | Try again later |
| 2 | Bad input | Fix the request; the error lists valid values |
| 3 | Not logged in, or the key was rejected | Ask the user to log in |
| 4 | Out of credits, or over the key's limit | Ask the user to add credits or raise the limit |
| 5 | Blocked by moderation | Change the prompt |

## What it won't do

- Prompt or open a browser without a person at the terminal. Add `--no-input` to be certain.
- Overwrite a file, unless you pass `--force`.
- Send a request with an option the model doesn't accept.
- Retry anything except a rate limit, so a retry can't bill you twice.

## Read these docs as text

[/llms.txt](/llms.txt) lists every page as Markdown.
