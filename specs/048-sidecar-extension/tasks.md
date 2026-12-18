# Tasks: Sidecar files, `--extension` and a source map

**Input**: `specs/048-sidecar-extension/`
**Tests**: `products/eventline/test/sidecars.test.js`, `test/folder.test.js`, `test/extension-blocks.test.js`, `test/namespaced-annotations.test.js`, `test/site.test.js`, `test/guarantee.test.js`.

## Phase 1: Setup

- [X] T001 Record `node scripts/bench.js` before (done in plan.md) and run `npm test` on the unchanged branch

## Phase 2: Foundational

- [X] T002 Tests: `load(target)` without options returns `overlays: {}` and `sources` whose `locate('model', ...)` maps each `.dsl` file, `count` equal to its `files` entry, in `test/folder.test.js` and `test/sidecars.test.js`
- [X] T003 `files(dir, ext)`, `prepare(text)` and `sources` in `lib/folder.js`

## Phase 3: User Story 1 - Sidecars join the overlay (P1)

- [X] T004 [US1] Tests: a single-file sidecar; three carriers in one overlay in order; a folder's two sidecars in name order; dot file and subfolder ignored; an unloaded namespace not read; `shop` with no extension; `shop.example` as the model; the `dsl` namespace; `\r\n` and trailing blank lines; an empty sidecar; sidecar sources in its own numbering
- [X] T005 [US1] `sidecarsOf()` and `load(target, { extensions })` in `lib/folder.js`; `FILES`, `attach()`, `filesOf()` and the `sidecars()` carrier in `lib/rules/extensions.js`

## Phase 4: User Story 2 - Sidecar errors and fact-twice (P1)

- [X] T006 [US2] Tests: a bad sidecar line and an unknown element (`line: null`, `endLine: null`, `subject: null`, `source` in the sidecar); copies of the example with no sidecar parser, a non-list return and a throwing parser, other sidecars and blocks still read; `fact-twice` across inline and sidecar (`line: null`) and across inline and a block in the second `.dsl` file (joined `line`, file `source`); inline and block overlay sources in file numbering; `check()` on a `parse()`d model of the same text reads no sidecar and reports no `fact-twice`; a namespace given to `check()` but not `load()` reads no sidecar
- [X] T007 [US2] `toFiles()`, the joined-line `Map` and `fact-twice` in `lib/rules/extensions.js`, each function within CC 8

## Phase 5: User Story 3 - `--extension` (P1)

- [X] T008 [US3] Tests: by package name from `products/eventline`, by path from another directory, twice; not found, throws while loading, not an extension (and the `default` fallback), a registry error, each on stderr with exit 1 and exact text; every other model command takes the option and prints as without it; without `--extension`, every command on every file in `examples/` prints as on main, apart from `source` in `validate -f json` (SC-002)
- [X] T009 [US3] `requireExtension()` in `lib/folder.js`; the option and `loadModel(file, names)` in `bin/eventline-axi`

## Phase 6: User Story 4 - `source` on every finding (P1)

- [X] T010 [US4] Tests: the reproduction folder's `source: { file: 'b.dsl', line: 2, endLine: 3 }` with `file`, `line`, `endLine` and `subject` unchanged; a single file's `source`; `source: null` without a line; a finding inside a block; text output `file:line` with a sidecar and plain lines for a single file without one
- [X] T011 [US4] `source` and the text column in `lib/commands/validate.js`

## Phase 7: User Story 5 - `eventline-axi/node` (P2)

- [X] T012 [US5] Tests: `require('eventline-axi/node')` exports `load`; `require('eventline-axi')` does not; `sources.locate` for a block line and a sidecar line
- [X] T013 [US5] `lib/node.js` and the `./node` export in `package.json`

## Phase 8: Docs and verification

- [X] T014 `EVENTLINE-AXI.md` section "Extensions and sidecars"; `docs/ARCHITECTURE.md` row, extensions paragraph and the lone `\r` limit
- [X] T015 `node scripts/build-site.js`, `git diff --exit-code site/eventline.js`, `npm test`
- [X] T016 Bench after, alternating with main; time `validate --extension @productline/kernel/example` on a 50x folder model, median of several runs
- [X] T017 PR to `main` with the bench tables, the timing, the bundle size and the release note; no version bump
