# Contract: dev server

## Command

`npm run dev` in `products/eventline`, which runs `vite`.
Extra arguments pass through: `npm run dev -- --port <n> --host <h>`.
Default address: `http://localhost:5173/productline/eventline/`, the base being `pages.json` `root`.
A busy port stops the server with an error; it never moves to another port.

## Paths

| Request | Answer |
|---|---|
| `/` | 302 to the base |
| `<base>` | `site/index.html` |
| `<base>` without its slash | 301 to `<base>` |
| `<base>app/` | `site/app/index.html` |
| `<base>app` | 301 to `<base>app/` |
| `<base><file>` | the file from `site/` |
| a path with no file | 404 |

## Plugin

`liveReload({ script, site, lib })` from `scripts/live-reload.mjs`; defaults are the absolute paths of `scripts/build-site.js`, `site/` and `lib/`.

## Config

`vite.config.mjs` exports `devConfig({ script, site, lib })`, which returns the Vite config, and `export default devConfig()`.

## Export

`require('scripts/build-site.js').OUTPUTS`: see [data-model.md](../data-model.md).
