# Contract: CLI and library surface

## Library (`products/eventline/lib/index.js`)

- `render(model, kind, format, theme, { context })`: every kind; with `context` the diagram is narrowed (spec FR-002, FR-003, FR-008); throws `Error` with `code` `UNKNOWN_CONTEXT` or `NO_CONTEXTS` for a bad name, `NO_FLOWS` when no flow has a step in it.
- `contexts(model)`: the overview rows of the data model.
- `contextOf(model, name)`: a context name, `(outside any context)` or `''`.
- `contextTies(model)`: the ties of the data model.

## `eventline-axi contexts <file> [-f toon|text|json] [--extension <module>]`

TOON, on a model of two contexts (illustrative; the shared formatter decides quoting and empty cells):

```text
contexts[2]{name,role,description,commands,readmodels,events,uses,usedBy}:
  Catalog,core,What the shop sells,12,3,12,"",Stock
  Stock,core,"How many there are, and where",12,3,12,Catalog,""
```

JSON: an array of row objects whose `uses` and `usedBy` are arrays.
No contexts: the formatter's empty result, then the hint `Wrap statements in context Name { ... } to make contexts`; exit 0.

## `eventline-axi diagram <kind> <file> --context <name>` and `diagrams <file> --context <name> [-o dir]`

| Case | Output | Exit |
|---|---|---|
| known name | the narrowed diagram; `diagrams` writes into `-o` or `diagrams/<name>/` | 0 |
| unknown name | `error: <name> is not a context of this model; did you mean <near>? Its contexts are A, B, C` (the did-you-mean part only when a name is near) | 1 |
| no contexts | `error: this model has no contexts; wrap statements in context Name { ... } to draw one` | 1 |
| with `--links` | `error: --links cannot be used with --context yet` | 1 |

Without `--context` on a large model, `diagram eventmodel` and `diagrams` print once on stderr `note: this model has N contexts; --context <name> draws one` and exit 0.

## `eventline-axi deps <file> <entity>`

Adds `context` after `kind`, blank when there is none.

## Home view

- Text: `counts:` gains `contexts: N` after `actors`, and `parse` prints the same counts.
- Large model: the `contexts` table and the hint `Run eventline-axi diagram eventmodel <file> --context <name> to draw one context` after the counts.
- JSON: `{ file, system, counts }` with `counts.contexts`, plus `contexts` (the JSON rows) for a large model.
