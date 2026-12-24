---
title: Get started
description: Install imgeneer, connect it to OpenRouter and make your first image.
---

<video src="https://siv-blog-assets.t3.tigrisfiles.io/demo.mp4" poster="/demo-poster.webp" controls muted playsinline preload="metadata" width="1200" height="520" aria-label="Terminal recording: listing the models, then generating panda.png in 9 seconds for $0.0435"></video>

<figure>
<img src="/panda.webp" alt="A red panda reading a blueprint, in flat vector style" width="280" height="280" loading="lazy">
<figcaption><strong>The output: <code>panda.png</code></strong> This is the image the command above made, in 9 seconds for $0.0435.</figcaption>
</figure>

## Install

You need Node 22.18 or newer, whichever package manager you use. The yarn command is for Yarn 1, because later versions have no global installs.

```bash
npm install -g imgeneer
```

## Log in

```bash
imgeneer auth login
```

Your browser opens OpenRouter, where you approve access. imgeneer then saves a key made for it. The page suggests a $25 spending limit for the key, and you can change it there.

Images are paid for with your OpenRouter credits. In our tests a 1K image cost $0.03 to $0.05. With `nano`, a 4K image cost $0.12 and an 8K image $0.35.

## Make an image

```bash
imgeneer gen "a fox mascot, flat vector style" --background transparent -o fox.png
```

imgeneer prints the path of the saved file, followed by the model, cost and time. Leave out `-o` and it names the file after your prompt.

## Interactive mode

Prefer to be asked? Run `imgeneer` on its own and answer a few questions. Press Enter to accept a default.

<video src="https://siv-blog-assets.t3.tigrisfiles.io/demo-interactive.mp4" poster="/demo-interactive-poster.webp" controls muted playsinline preload="metadata" width="1040" height="860" aria-label="Terminal recording: interactive mode asks for a prompt, model, ratio, size, quality, background and file name, then saves otter.png in 9 seconds for $0.0435"></video>

<figure>
<img src="/otter.webp" alt="An otter astronaut waving, with Earth behind it, in flat vector style" width="280" height="280" loading="lazy">
<figcaption><strong>The output: <code>otter.png</code></strong> Made from the answers above, in 9 seconds for $0.0435.</figcaption>
</figure>

## Edit an image

Give the image as a reference and describe the change.

```bash
imgeneer gen "make the overalls red" --ref fox.png --background transparent -o fox-red.png
```

Add `--background transparent` whenever the result should stay transparent, even if the reference already is.

Repeat `--ref` to combine several images, such as a character and a style to follow.

## Try more options

```bash
# A wide 4K banner
imgeneer gen "misty mountains at dawn" -m nano -r 21:9 -s 4k -o banner

# Crisp text in a detailed layout
imgeneer gen "a poster that reads 'Open late'" -m sunburst -q high -o poster.png

# An animated gif
imgeneer gen "the fox waves, plain cream background" --ref fox.png --format gif --frames 8 -o wave.gif

# Check a request without sending it
imgeneer gen "a fox" -s 2k -r 16:9 --dry-run
```
