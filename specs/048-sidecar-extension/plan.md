# Implementation Plan: Sidecar files, `--extension` and a source map

**Branch**: `feat/sidecar-extension-159` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

`lib/folder.js` learns to find the sidecars of the namespaces it is given, prepares each like a folder part, builds the source map with the kernel's `createSourceMap()`, records the sidecars and the map against the model in a `WeakMap` that `lib/rules/extensions.js` owns, and runs the carriers through `run()` to return `overlays`.
`run()` gains the sidecar carrier after blocks, maps inline and block entry sources to files when the model has a record, keeps each entry's joined line beside it, and reports `fact-twice` with `source` and a joined `line` or `null`.
`check()` and `lib/rules/index.js` are unchanged, so `site/eventline.js` is byte-identical.
The CLI gains a repeatable `--extension` on every model command, resolved from the current directory, and `validate` adds `source` to every finding.
A new `lib/node.js`, exported as `eventline-axi/node`, exports `load`.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: `@productline/kernel` (workspace: `createRegistry`, `runCarrier`, `buildOverlay`, `createSourceMap`, `KernelError`), `commander`; no new dependency.
**Storage**: files read by the CLI side only.
**Testing**: `node --test` through the root `npm test`; CLI tests spawn `bin/eventline-axi`.
**Target Platform**: Node library and CLI; `lib/index.js` and what it reaches, minus the stubbed `lib/rules/extensions.js`, is the browser bundle.
**Project Type**: npm workspace (`products/eventline`, `packages/kernel`); the kernel is not changed.
**Performance Goals**: P0 edit loop unchanged: `parse`, `check` and the board do not change, and `run()` only runs with extensions. `load()` is P2 (< 2 s); with extensions it adds one directory read or one `stat` per namespace, one read per sidecar, and the carriers.
**Constraints**: the pure entry stays pure and the bundle byte-identical (FR-022); every existing finding field keeps its value; output without `--extension` unchanged apart from `source` in `validate -f json`; docs one sentence per line, no em dashes; no version bump; `lib/rules/extensions.js` functions stay within CC 8.
**Scale/Scope**: `lib/folder.js`, `lib/rules/extensions.js`, `lib/commands/validate.js`, `bin/eventline-axi`, a new `lib/node.js`, `package.json` exports, two docs; one new test file and additions to two.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | file reading stays in `lib/folder.js`, `bin/` and `lib/commands/`; `lib/rules/extensions.js` holds only a `WeakMap` and pure kernel calls; `lib/node.js` is a separate entry the pure entry never reaches | pass |
| II. The model is the only source of truth | sidecars feed overlays only; no diagram reads them | pass |
| III. One implementation | `check()` is the same function in the browser and the CLI; the browser never has a loaded model, so it never has sidecars, as spec FR-008a records | pass |
| IV. Performance | P0 code paths unchanged; bench before (below) and after; bundle byte-identical | pass |
| V. Generated docs | no rule is added; `docs/RULES.md` unchanged; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js` with `git diff --exit-code site/eventline.js`, bench | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/048-sidecar-extension/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── cli.md
│   └── node-api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/eventline/
├── package.json                 # exports "./node": "./lib/node.js"
├── bin/eventline-axi            # --extension on every model command; module loading errors; KernelError message
├── lib/node.js                  # new: exports load
├── lib/folder.js                # load(target, { extensions }), files(dir, ext), prepare(text), sidecars, sources, requireExtension(name, cwd)
├── lib/rules/extensions.js      # FILES WeakMap, attach(), sidecars carrier, file mapping, fact-twice
├── lib/commands/validate.js     # source on every finding; file:line text when more than one file was read
├── EVENTLINE-AXI.md             # --extension, sidecars, source, eventline-axi/node, parse() vs load()
├── docs/ARCHITECTURE.md         # lib/node.js row; run() reads sidecars; load() returns overlays and sources; the known \r limit
└── test/
    ├── sidecars.test.js         # new: load(), overlays, sidecar errors, fact-twice, sources, the node entry, the CLI
    ├── folder.test.js           # load() without options returns overlays {} and sources
    └── extension-blocks.test.js # unchanged; run() on a parse()d model behaves as today
```

Structure Decision: everything that touches files stays in `lib/folder.js` and the CLI; the only shared state between `load()` and `check()` is the `WeakMap` inside the already stubbed `lib/rules/extensions.js` (spec Q1).

## Design

### `lib/folder.js`

- `files(dir, ext = '.dsl')`: today's filter with the suffix as a parameter, so sidecars of `ns` are `files(dir, '.' + ns)`.
- `prepare(text)`: `text.replace(/\r\n/g, '\n').replace(/\n*$/, '\n')`, today's folder-part rule, now shared by folder parts and sidecars (spec FR-004a).
- `sidecarsOf(target, isDir, namespaces)`: for each namespace other than `dsl`, in the order given, a folder's `files(dir, '.' + ns)`, or a single file's sibling (`path.parse(target)` with `ext` replaced by `.ns`, or `.ns` appended when `ext` is empty), skipped when it is the model file itself or not a file; returns `[{ namespace, name, text }]` with prepared text.
- `load(target, { extensions } = {})`: builds `model`, `text`, `files` and `locate` exactly as today; builds `sources` (`add('model', ...)` per `.dsl` file with `count` from its `files` entry, spec FR-007); when `extensions` is non-empty, reads the sidecars, adds each to `sources`, and requires `lib/rules/extensions.js` to call `attach(model, { sidecars, sources })` and `run(model, extensions)`, whose `overlays` it returns and whose findings it drops (FR-012a); otherwise `overlays: {}`.
  A `KernelError` from the registry propagates (FR-014).
- `requireExtension(name, cwd)`: `require.resolve(name, { paths: [cwd] })`; a resolve failure is `Cannot load extension <name>: module not found`; then `require()`, whose throw is `Cannot load extension <name>: <message>`; the value is the export, or its `default` when that is an object with a string `namespace` (Q4); anything else is `<name> does not export an extension definition`.
  Not exported from `lib/node.js` (the entry exports `load` only); `bin/eventline-axi` requires it from `lib/folder.js`.

### `lib/rules/extensions.js`

- `const FILES = new WeakMap()`; `attach(model, record)` sets it; `filesOf(model)` reads it, for `validate`'s file count.
- `inline()` and `blocks()` keep today's shape; each entry is pushed as `[ns, entry, joinedLine]`.
- `sidecars(registry, model, index, loaded, record, found)`: for each recorded sidecar of a loaded namespace, in record order, `runCarrier(registry, ns, 'sidecar', text, { model, index, file: name, line: 1 })` in `try`, catching exactly as `blocks()` does, but the failure finding has `line: null` and `source: { file: name, line: 1, endLine: 1 }`; carrier findings keep their `source` and get `line: null`; entries are pushed as `[ns, entry, null]`.
- `toFiles(entries, sources)`: when the model has a record, each inline or block entry's `source` becomes `sources.locate('model', source.line, source.endLine)`; a `Map` from that new source object to the entry's joined line is kept (research R2).
- `run()`: builds the entry list inline, then blocks, then sidecars; maps it with `toFiles()` when recorded; per loaded namespace calls `buildOverlay`; when recorded, appends its `fact-twice` findings with `line` from the `Map` (joined, or `null` for a sidecar place) and their `source` (FR-008); the returned findings keep `source` when they have one (sidecar findings and `fact-twice` only), so `check()` passes it through `extensionFinding()` unchanged, where `line: null` gives `endLine: null` and `subject: null` (`subjectAt(null)` is already `null`).
- `at()` stays `line` from the carrier's source, which for inline and block carriers is the joined line because `runCarrier` is called with the joined start line; sidecar findings never go through it (FR-008b).
- No cache of `run()` between `load()` and `check()`: each parser runs twice per `validate` (FR-012a allows either; research R3).

### `lib/commands/validate.js`

- `run(model, opts)` takes `opts.loaded` (the `load()` result) and `opts.extensions`; `check(model, { profile, extensions })`.
- Each finding gets `source`: kept when present (sidecar, `fact-twice`), else `sources.locate('model', line, endLine ?? line)` for an integer `line`, else `null` (FR-010); computed before today's folder rewrite of `line` and `file`, which stays for folders of several `.dsl` files.
- Text: `many = files.length + filesOf(model).sidecars.length > 1`; the line column is `source.file:source.line` when `many` and `source`, else `line` as today (FR-012).

### `bin/eventline-axi`

- A helper `withExtension(cmd)` adds `.option('--extension <module>', 'Load an extension (repeatable), resolved from the current directory', collect, [])` to the default command and each model command (spec FR-016).
- `loadModel(file, names)`: requires each name with `requireExtension(name, process.cwd())`, then `load(file, { extensions })`; a `KernelError` prints `error: <message>`, a module error prints `error: <message>`, a parse error keeps `error: parse failed: <message>`; all to stderr with exit 1 (FR-018, FR-019).
- `validate` passes `loaded` and `extensions` to the command; other commands print as today (Q2).

### `lib/node.js` and `package.json`

- `module.exports = { load: require('./folder').load };` and `"./node": "./lib/node.js"` in `exports`.

### Docs

- `EVENTLINE-AXI.md`: a section "Extensions and sidecars" after "A model in several files": `--extension`, its errors, sidecar naming and order, only loaded namespaces, the `dsl` and self-sidecar cases, `source` on findings (`null` without a line), `require('eventline-axi/node').load`, and that `check()` on a `parse()`d model reads no sidecars, so `load()` is the path for files.
- `docs/ARCHITECTURE.md`: a `lib/node.js` row; the extensions paragraph says `run()` reads sidecars after blocks and maps sources to files for a loaded model, and `load()` returns overlays and sources; a known limit: a single-file model with lone `\r` line endings already counts lines differently from `parse()`, so its `source` lines can be off; left to a follow-up.

## Bench and bundle

- Before (2026-12-17, load 0.14): 1x parse 0.78, check 0.80, board 2.14, loop 2.46 ms; 10x parse 2.03, check 2.62, board 18.45, loop 13.97 ms; 50x parse 7.76, check 12.43, board 154.29, loop 153.55 ms; 50x+@link check 19.03; 50x+@board check 18.59; 50x-shared check 8.69; bundle 60.5 kB gzip.
- After: the same table, alternating main and branch runs in one window; any cell more than 5% apart re-run with many 50x repeats. `bench.js` renames annotations into unknown names (#171) and runs `check` without extensions, so it does not exercise the changed `run()`; the PR says so.
- Bundle: `node scripts/build-site.js`, then `git diff --exit-code site/eventline.js`; gzip 60,547 before and after.

## Test strategy

- Test first, one test per acceptance scenario and edge case, messages verbatim, in `test/sidecars.test.js` with temporary folders as `test/folder.test.js` builds them.
- `load()`: single file with a sidecar; three carriers in one overlay in order; folder with two sidecars in name order; dot file and subfolder ignored; unloaded namespace not read; no options gives `overlays: {}` and `sources`; `shop` without extension; `shop.example` as the model; `dsl` namespace; `\r\n` and trailing blank lines in a sidecar; empty sidecar.
- Errors: a bad sidecar line, an unknown element, `fact-twice` across inline and sidecar and across a block in the second `.dsl` file (joined `line`, file `source`), a copy of the example with no sidecar parser, one returning a non-list, one throwing, each with other sidecars still read.
- `sources.locate` for a `.dsl` line in the second file, a block line and a sidecar line; `count` matches `files`.
- `check()` on a `parse()`d model of the same text: no sidecar findings, no `source`, no `fact-twice` (FR-008a); a namespace given to `check()` but not `load()` reads no sidecar.
- CLI: `--extension @productline/kernel/example` (cwd `products/eventline`) and by path from another cwd; twice; not found, throws, not an extension, registry error (stderr, exit 1, exact text); `source` on every `validate -f json` finding including `null`; the reproduction folder's `source: { file: 'b.dsl', line: 2, endLine: 3 }` with `file`, `line`, `endLine`, `subject` unchanged; text output `file:line` with a sidecar, plain lines for a single file; every other command's output unchanged with and without `--extension` on an example.
- `eventline-axi/node` exports `load`; `require('eventline-axi')` has no `load`.
- Unchanged: guarantee goldens, `extension-blocks.test.js`, `namespaced-annotations.test.js`, `site.test.js`.

## Notes for #160 and #161

- #160 moves `source` onto every finding in `check()` itself; the record in the `WeakMap` already has the source map it needs.
- #161 is untouched: the stub boundary is unchanged.

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
|---|---|---|
| A `WeakMap` shared by `load()` and `check()` | the owner's Q1 answer: `check()`'s signature and the bundle stay unchanged | `check()` options change `lib/rules/index.js` and the bundle (Q1 B) |
