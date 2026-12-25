# Security

## Report a problem

Please report it privately through [GitHub's security form](https://github.com/SivaramPg/imgeneer/security/advisories/new), not in a public issue. Include the steps to reproduce it and what someone could do with it. This is a one-person project, so replies are best effort.

If your OpenRouter key was exposed, delete it first in your [OpenRouter keys](https://openrouter.ai/keys).

## Supported versions

Only the latest version on npm gets fixes.

## What matters most

- Anything that leaks a key, or sends it somewhere other than OpenRouter
- A login that another program or website can hijack
- Text from the network that can control your terminal, or a file written where you didn't ask
- A way to get past the checks that run before you are billed

Your key is stored unencrypted in a file that only your user account can read. That is [documented](https://imgeneer.sivaram.dev/docs/settings/), so it isn't a new finding.
