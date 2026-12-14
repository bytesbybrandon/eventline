# Data Model: board repeats

No parsed-model entities change.

## Repeat node (board)

| Field | Value |
|---|---|
| `id` | `rep:<n>:<original id>`, `n` counting repeats in placement order from 0 |
| `repeatOf` | the original's id |
| `lane`, `kind`, `label` | the original's |
| `assumed`, `declared`, `implied`, `planned` | the original's, when set |
| `sub` | `repeat`, or `repeat · <original sub>` when the original is dashed by one of those flags or `declared: false` |
| `indent` | `26` when hung under a command, else absent |
| `col`, `row` | from the grid |
| absent | `owner`, `slice`, `notes`, `fullNotes`, `ranges`, `checks`, `triggers` |

## Board edge

`{ from, to, kind, label }` unchanged in shape; a repeated edge has `from` or `to` set to the repeat's id and keeps `kind` and `label`.

## Generic graph (`boardToGraph`)

Unchanged for every model: no repeat nodes, and edge ends mapped back to originals.

## SVG

A repeat's `.nd` group: `data-id` (repeat id), `data-of` (original id), `data-kind`, `data-label` (the original's); no `data-lines`, no DOM `id`.
