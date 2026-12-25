# Data Model: archline-axi

**Date**: 2026-12-25

The CLI holds no state between runs; these are the values one run passes between its steps.

## Invocation

- `command`: one of `home` (no command word), `list` (no argument), `draft`, `check`, `graph`, `metrics`, `rules`, `export`, `help`.
- `target`: the model path, a `.dsl` file or a folder; absent for `list` and `rules`.
- `format`: `toon` (default), `json` or `text`.
- `mode`: for `draft`, one of `MODES`, `eda` by default.
- `out`: for `export`, the file to write, or absent for stdout.
- Validation: FR-006, FR-009, FR-010 and FR-011, all before any file is read; a failure is exit 2.

## Opened model

- `name`: `path.basename(path.resolve(target))`.
- `source` and `draft`: what `importEventlineDsl(load(target).text, { parse, name })` returns.
- `archFile`: the sidecar path, or null when there is none.
- `arch`: the prepared sidecar text, or `DEFAULT_ARCH`.
- `checked`: `parseArch(arch, archReferences(draft))`, with `ok`, `diagnostics` and `fields`.
- Validation: FR-012's rows for a model that cannot be read, does not parse or does not translate, and for several sidecars.

## Document

- `doc`: `decodeDocument` of `{ version: DOC_VERSION, arch, source, positions: {}, history: [] }`, built only when `checked.ok` is true.
- States: not built (the gate failed, exit 1 where a document is needed), built, or refused after the gate (exit 70).

## Outputs

- Home view: `{ model, arch, style, counts: { nodes, edges, errors, warnings, infos }, findings }`, with `nodes` and `edges` null when the gate fails.
- Listing: rows `{ file, arch }`.
- The other commands print engine values as the spec's FR-018 to FR-023 say; [contracts/cli.md](./contracts/cli.md) has each shape.
