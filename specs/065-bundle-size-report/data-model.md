# Data Model: bundle sizes reported by CI, with fixed limits

## Limits file

`products/eventline/bundle-limits.json`: an object whose keys are bundle paths relative to `products/eventline/` and whose values are gzip limits in bytes (positive integers).
Its keys equal the files the site build writes for the names `bundles()` returns in `scripts/build-site.js`: `main` as `site/eventline.js`, any other name as `site/<name>.js`.

## Size row

`{ file, gzip, limit, base }` from `measure()`:

- `file`: the key from the limits file.
- `gzip`: `zlib.gzipSync` length of the committed file, or `null` when the file is missing.
- `limit`: the value from the limits file.
- `base`: the base commit's gzip length, `null` when the file is new there, or `undefined` when there is no base ("n/a").

## Table

Markdown, one row per bundle in limits-file order:

| Bundle | gzip bytes | Limit | Change | Status |
|---|---|---|---|---|

`Change` is a signed byte count (`+123`, `-45`, `0`), `new` or `n/a`; `Status` is `within` or `over` (or `missing`).
