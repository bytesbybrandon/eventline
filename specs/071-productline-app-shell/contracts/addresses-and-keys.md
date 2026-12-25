# Contract: addresses, builds and storage keys

## Addresses (`pages.json`)

| Key | Address | Served from | Changes here |
|---|---|---|---|
| `site` | `/productline/` | `pages/` | none (FR-009) |
| `root` | `/productline/eventline/` | `products/eventline/site/` | none |
| `archline` | `/productline/archline/` | `products/productline/app/dist/` | the source folder only |
| `productline` | `/productline/app/` | `products/productline/app/dist-productline/` | new |

`scripts/build-pages.js` refuses a `productline` value that is not a folder below `site`, or that equals `root` or `archline`.

## Routes

| Build | Routes |
|---|---|
| archline | `/`, `/app`, `/docs`, `/docs/<slug>` (unchanged) |
| productline | `/` |

## Location hash read by the productline build

| Hash | Meaning |
|---|---|
| `#project=<id>` | open the saved project `<id>`; the app writes it once a project is saved |

Other hashes (`#play=`, `#share=`, `#m=`) are not read by this build (spec Out of scope).

## Storage keys

| Key | productline's build | archline's build |
|---|---|---|
| `eventline.app.v1.model.<id>`, `eventline.app.v1.index` | read and written, through the store only | not touched |
| `productline.v1.meta` | read and written, through the store only (`last`) | not touched |
| `productline.v1.ui.animate`, `productline.v1.ui.drawer.left`, `productline.v1.ui.drawer.right` | read and written, through `src/lib/preferences.ts` | not touched |
| `archline.document` | read only, by the store, for spec 069 FR-038 (no offer in this lane) | read and written, as today |
| `archline.document.rejected`, `archline.animate`, `archline.drawer.left`, `archline.drawer.right` | never touched | read and written, as today |
