---
title: Login and settings
description: Where your key and defaults live, and how to change them.
---

## Ways to log in

| Situation | Command |
|---|---|
| On your own computer | `imgeneer auth login` |
| Over SSH or in a container | `imgeneer auth login --paste` |
| You already have a key in a file | `imgeneer auth login --key - < key.txt` |
| In CI | Set `OPENROUTER_API_KEY` |

`OPENROUTER_API_KEY` takes priority over a saved key.

`imgeneer auth status` checks the key and shows what is left of its limit. `imgeneer auth logout` deletes the saved key from your computer. To stop the key working entirely, delete it in your [OpenRouter keys](https://openrouter.ai/keys).

## Set your defaults

```bash
imgeneer config set model sunburst
imgeneer config set dir ./images
imgeneer config get
imgeneer config unset model
```

You can set `model`, `size`, `ratio`, `quality`, `format` and `dir`, the folder for images saved without `-o`. An option on the command line always wins. If a model can't use one of your defaults, imgeneer uses that model's own.

## Files

| File | Holds |
|---|---|
| `~/.config/imgeneer/config.json` | Your defaults. Safe to edit and share. |
| `~/.config/imgeneer/auth.json` | Your key, unencrypted. Only your user account can read it. |

On Windows the folder is `%APPDATA%\imgeneer`. imgeneer follows `XDG_CONFIG_HOME` if you set it, and `IMGENEER_CONFIG_DIR` chooses the folder directly.
