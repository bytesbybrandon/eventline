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
| `<base>app/` | `site/app/index.html` |
| `<base>app` | 301 to `<base>app/` |
| `<base><file>` | the file from `site/` |
| a path with no file | 404 |

## Plugin

`liveReload({ script })` from `scripts/live-reload.mjs`, default `script` the absolute path of `scripts/build-site.js`.

## Export

`require('scripts/build-site.js').OUTPUTS`: see [data-model.md](../data-model.md).
