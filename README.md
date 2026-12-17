# productline

This repository holds eventline and the products built on it, as one npm workspace.

| Folder | What it holds |
| :--- | :--- |
| [products/eventline](./products/eventline/) | The eventline notation, the `eventline-axi` CLI, its site and its docs. Start with its [README](./products/eventline/README.md). |
| [packages/kernel](./packages/kernel/) | `@productline/kernel`, code the products share. It is private, not yet published, and stays pure so it can run in the browser. |
| [docs-site](./docs-site/) | The documentation site, built with Astro Starlight. It has its own lockfile and needs Node 22.23.4 or newer. |
| [scripts](./scripts/) | Scripts for the whole repository: assembling the GitHub Pages tree and checking its accessibility. |

Run `npm ci` and `npm test` at the root to install and test every workspace.
See [CONTRIBUTING.md](./CONTRIBUTING.md) to contribute.

## License

MIT. See [LICENSE](./LICENSE).

Exception: the modeling app served at `/app` ([`products/eventline/site/app/`](./products/eventline/site/app/)) is AGPL-3.0-only. See [its LICENSE](./products/eventline/site/app/LICENSE).
