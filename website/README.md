# imgeneer website

```bash
npm install
npm run dev
npm run deploy
```

`npm run deploy` builds the site and publishes it to https://imgeneer.sivaram.dev with the [Cloudflare CLI](https://developers.cloudflare.com/cf/), using `cloudflare.config.ts`. To build for another domain, set `SITE_URL` and change `domains` in that file.

Docs are Markdown files in `src/content/docs`. Icons are [Solar](https://icon-sets.iconify.design/solar/) bold duotone by 480 Design, listed in `src/components/Icon.astro`. Their CC BY 4.0 license requires the credit in the footer. The GitHub logo and the Claude, Codex and Cursor logos in `src/assets` come from [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT) and are trademarks of their owners. The package manager logos in `src/assets/managers` come from [Simple Icons](https://simpleicons.org) (CC0). The models page is generated from the CLI's `src/models.ts`, so build from a full checkout of the repository.
