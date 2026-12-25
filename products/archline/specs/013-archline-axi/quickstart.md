# Quickstart: archline-axi

**Date**: 2026-12-25

## Prerequisites

- Node 22 or later, and `npm ci` at the productline repository root.
- Run from `products/archline/`.

## Scenarios

1. Home view without a sidecar: `node bin/archline-axi.mjs test/fixtures/twitter-pure.dsl` prints `arch: (none, using the default)` and a `next_step` that starts with `draft`; exit 0.
2. Start the text: `node bin/archline-axi.mjs draft test/fixtures/cli/billing.dsl` prints the default `.arch` text; `--mode rpc` exits 2 listing the modes.
3. Check: `node bin/archline-axi.mjs check test/fixtures/cli/billing.dsl` prints two findings from `test/fixtures/cli/billing.arch` (one `warn`, one `info`); exit 0.
4. Graph and metrics: `graph` prints `nodes` and `edges` tables, `metrics` the `metrics` object.
5. Export: `node bin/archline-axi.mjs export test/fixtures/cli/billing.dsl -o /tmp/billing.json` prints `export:` with `wrote` and `format: 7`; the file opens with `decodeDocument`.
6. Errors: `node bin/archline-axi.mjs graph test/fixtures/cli/billing.dsl --bogus` exits 2, `node bin/archline-axi.mjs missing.dsl` exits 74, `node bin/archline-axi.mjs grpah` exits 2 listing the commands.
7. Fast path: `node bin/archline-axi.mjs --version` prints `0.1.0`.
8. Packed: `npm pack` in `products/archline`, unpack the tarball in a temporary folder, link the repository's installed `node_modules` beside it, and run `node <folder>/package/bin/archline-axi.mjs rules` from another empty folder; it prints the `rules` table (SC-006).

Every expected output is in [the spec](./spec.md) and [contracts/cli.md](./contracts/cli.md).
