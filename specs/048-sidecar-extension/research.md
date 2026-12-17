# Research: sidecar files, `--extension` and a source map

## R1: Sharing the files between `load()` and `check()`

Decision: a `WeakMap` in `lib/rules/extensions.js`, keyed by the model object `load()` returns, holding `{ sidecars, sources }`.
Rationale: the owner's Q1 answer; `check()` already requires that module only when extensions are given, and the site build stubs it, so nothing in the bundle changes; a `WeakMap` lets a model be collected with its record.
Alternatives: `check()` options (bundle changes, Q1 B); `load()` returning findings (Q1 C).

## R2: Joined lines for `fact-twice`

Decision: keep each entry's joined line beside it while its source is mapped to the file, in a `Map` from the mapped source object to the joined line.
Rationale: `createSourceMap().locate` maps joined lines to files but not back; `buildOverlay`'s `fact-twice` finding carries the entry's own `source` object (`kernel(..., { source: e.source })`), so the object identifies the place and the `Map` gives its joined line, or `null` for a sidecar entry.
Alternatives: inverting through `files` (a second mapping to keep in step with the source map, as the reviewer noted).

## R3: Running the carriers twice

Decision: no cache; `load()` runs the carriers for the overlays and `check()` runs them again for the findings.
Rationale: the spec allows either, provided results are identical; the carriers are pure functions of the model, the record and the extensions, so two runs give the same results; `validate` is a P1 command and a cache keyed on the extensions array adds state for no measured need.
Alternatives: caching `run()`'s result in the record when the extensions array is the same object.

## R4: Resolving `--extension`

Decision: `require.resolve(name, { paths: [process.cwd()] })`, then `require()`.
Rationale: with `paths`, a relative name resolves against the given folder and a package name searches that folder's `node_modules` upward, which is Node's resolution from the current directory; resolving first separates "not found" from a module whose own `require` fails while loading, which is the throw case.
`require()` of an ES module works on Node 22 and gives its namespace, so the `default` fallback (Q4) covers `export default defineExtension(...)`.

## R5: Sidecar text preparation

Decision: the folder-part rule, `\r\n` to `\n`, trailing line breaks dropped, one `\n` added, for every sidecar.
Rationale: spec FR-004a; the line count is then `split('\n').length - 1`, the same rule as a folder part, so `sources` counts agree with the text the parser gets.
A single-file model with lone `\r` endings already counts lines differently from `parse()`; it is a known limit recorded in `docs/ARCHITECTURE.md`, left to a follow-up.

## R6: Which files of a single-file model are sidecars

Decision: `path.parse(target)`: `dir` and `name` with `.ns` (`name` keeps every dot but the last); when `ext` is empty, `base + '.ns'`; skipped when it resolves to the model file or is not a file; never for `dsl`.
Rationale: spec FR-001 and Q3.
