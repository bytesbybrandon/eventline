# Data model: sidecar files, `--extension` and a source map

## Sidecar (internal)

`{ namespace, name, text }`: `name` the file name in the model's folder, `text` prepared by the folder-part rule (spec FR-004a).
Listed per loaded namespace in the order extensions are given, and within a namespace by name.

## File record (internal, `WeakMap` in `lib/rules/extensions.js`)

`model -> { sidecars, sources }`, set by `load()` when extensions are given; read by `run()` and by `validate` for the number of files read.

## Source map (`load().sources`)

The kernel's `createSourceMap()`: `add(origin, { line, count, file, fileLine })`, `locate(origin, line, endLine?) -> { file, line, endLine } | null`.

| Origin | Ranges |
|---|---|
| `model` | one per `.dsl` file: `line` its start in the joined text, `count` its lines (`files` entry `end - start + 1`), `fileLine` 1 |
| sidecar name | one: `line` 1, `count` its prepared text's `split('\n').length - 1`, `fileLine` 1 |

## Source

`{ file, line, endLine }` in a file's own numbering.

## Finding additions

| Finding | `line` | `endLine` | `subject` | `source` |
|---|---|---|---|---|
| core, inline or block carrier, from `check()` | joined | as today | as today | absent; `validate` adds it from `locate('model', ...)`, or `null` without a line |
| sidecar carrier or failure, from `check()` | `null` | `null` | `null` | the sidecar place |
| `fact-twice`, from `check()` on a loaded model | joined at the second place, or `null` when that is a sidecar | from `extensionFinding()` | from `extensionFinding()` | the second place |

`fact-twice` is a kernel finding: severity `error`, rule `fact-twice`, namespace `kernel`, tier `invariant`.

## `load()` result

`{ model, text, files, locate, overlays, sources }`; `overlays` is `{ [namespace]: { namespace, elements, statements } }`, `{}` without extensions.
