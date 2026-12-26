# productline

This repository holds eventline and the products built on it, as one npm workspace.

| Folder | What it holds |
| :--- | :--- |
| [products/eventline](./products/eventline/) | The eventline notation, the `eventline-axi` CLI, its site and its docs. Start with its [README](./products/eventline/README.md). |
| [products/archline](./products/archline/) | archline turns an eventline model and its non-functional requirements into an architecture you can trace. Its app is at https://bytesbybrandon.github.io/productline/archline/ and its CLI is the npm package `archline-axi`. Start with its [README](./products/archline/README.md). |
| [products/frontline](./products/frontline/) | frontline draws the screens an eventline model states as a wireframe and reports what the model leaves unsaid about them. Its CLI is the npm package `frontline-axi`, and its site is at https://bytesbybrandon.github.io/productline/frontline/, with the app at https://bytesbybrandon.github.io/productline/frontline/app/ and the docs at https://bytesbybrandon.github.io/productline/frontline/docs/. Start with its [README](./products/frontline/README.md). |
| [products/productline](./products/productline/) | productline is one app for an event model and its aspects. Its first part is the project store, which saves projects as eventline's model records; the app and the npm package are not published yet. Start with its [README](./products/productline/README.md). |
| [packages/kernel](./packages/kernel/) | `@productline/kernel`, code the products share. Published to npm from 0.1.0, and pure so it can run in the browser. |
| [docs-site](./docs-site/) | The documentation site, built with Astro Starlight. It has its own lockfile and needs Node 22.23.4 or newer. |
| [scripts](./scripts/) | Scripts for the whole repository: assembling the GitHub Pages tree (the products page at `/productline/`, eventline under `/productline/eventline/`, archline under `/productline/archline/`, frontline under `/productline/frontline/`) and checking its accessibility. |

Run `npm ci` and `npm test` at the root to install and test every workspace.
See [CONTRIBUTING.md](./CONTRIBUTING.md) to contribute.

## License

MIT. See [LICENSE](./LICENSE).

Exception: the modeling app served at `/productline/eventline/app/` ([`products/eventline/site/app/`](./products/eventline/site/app/)) is FSL-1.1-MIT. See [its LICENSE](./products/eventline/site/app/LICENSE).

Exception: archline's app served at `/productline/archline/` and frontline's page served at `/productline/frontline/` ([`products/productline/app/`](./products/productline/app/)) is FSL-1.1-MIT. See [its LICENSE](./products/productline/app/LICENSE).

FSL-1.1-MIT lets anyone read, use and change the code for any purpose except a competing commercial product or service, and each version also becomes MIT two years after it is made available.
