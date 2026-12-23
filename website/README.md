# imgeneer website

```bash
npm install
npm run dev
npm run deploy
```

`npm run deploy` builds the site and publishes it to https://imgeneer.sivaram.dev with the [Cloudflare CLI](https://developers.cloudflare.com/cf/), using `cloudflare.config.ts`. To build for another domain, set `SITE_URL` and change `domains` in that file.

Docs are Markdown files in `src/content/docs`. Icons are [Phosphor](https://phosphoricons.com) (MIT), listed in `src/components/Icon.astro`. The Claude, Codex and Cursor logos in `src/assets/agents` come from [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT) and are trademarks of their owners. The models page is generated from the CLI's `src/models.ts`, so build from a full checkout of the repository.
