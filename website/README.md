# imgeneer website

```bash
npm install
npm run dev
SITE_URL=https://your-domain npm run build
```

`SITE_URL` sets the canonical links, the share image URL and the links in `llms.txt`.

Docs are Markdown files in `src/content/docs`. Icons are [Phosphor](https://phosphoricons.com) (MIT), listed in `src/components/Icon.astro`. The Claude, Codex and Cursor logos in `src/assets/agents` come from [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT) and are trademarks of their owners. The models page is generated from the CLI's `src/models.ts`, so build from a full checkout of the repository.
