# Tasks: a formatter for .dsl models

**Input**: `specs/053-dsl-formatter/`
**Tests**: in `products/eventline/test/format.test.js`, `test/guarantee.test.js`, `test/api.test.js`, `test/site.test.js` and `test/playground.test.js`; paths below are under `products/eventline/`.

## Phase 1: Setup

- [X] T001 Run `npm test` from the root, measure `site/eventline.js` and run `node scripts/bench.js` on main before changes

## Phase 2: Foundational

- [X] T002 Move `MODELS` and `BROKEN` from `test/guarantee.test.js` into `test/fixtures/guarantee/models.js` and import them; goldens unchanged (FR-016)

## Phase 3: User Story 1 - Format a model from the library (P1)

- [X] T003 [US1] Tests: acceptance over every example, every `.dsl` under `test/fixtures/`, every `MODELS` and `BROKEN` text and the US1 messy model (equivalent, no `FormatError`, idempotent; `BROKEN` unchanged with `ParseError`); the SC-006 raw-text probes; `Given a (draft`; comment levels (a) to (d); closers at the opener's level; scenario head one level under its command; blank-line runs; `\r\n`; empty and comment-only models; a forced self-check failure returns `FormatError`, in `test/format.test.js`
- [X] T004 [US1] `format` and `FormatError` in `lib/format.js` with a P1 budget block; `"./format"` in `package.json` exports
- [X] T005 [US1] Purity check loads `lib/format.js` too, in `test/api.test.js`

## Phase 4: User Story 2 - Format and check files from the CLI (P1)

- [X] T006 [US2] Tests: print, `--write`, `--check` for a file and a folder per `contracts/cli.md`, including the folder print layout, both flags together, a part parse error, a joined-model error mapped to its file and line, and nothing written on any error, in `test/format.test.js`
- [X] T007 [US2] `lib/commands/format.js` and the `format <target>` command in `bin/eventline-axi`

## Phase 5: User Story 3 - Format in the modeling app (P2)

- [X] T008 [US3] `bundle()` takes a global and a per-bundle externals map; `scripts/build-site.js` writes `site/format.js`
- [X] T009 [US3] Tests: `site/format.js` freshness in a `vm` with `site/eventline.js` on every example and SC-006 probe, its 4,000-byte gzip budget, `site/eventline.js` byte-identical, in `test/site.test.js`; the app script list gains `../format.js` and the Format button, in `test/playground.test.js`
- [X] T010 [US3] Format button and action in `site/app/index.html` and `site/app/app.js`, with the editor's single-step edit of the changed span, caret kept on its line, disabled while read-only

## Phase 6: Polish

- [X] T011 Reformat the four changed examples with `format`; test that every example is already formatted; `node scripts/build-site.js`; update the `site/index.html` twitter-pure listing
- [X] T012 Docs: EVENTLINE-AXI.md (command and entry), LANGUAGE.md Layout section and complete-model blocks, README.md, EXAMPLES.md, INTERVIEW_SIMULATION.md and TWITTER-TRANSLATION.md quotes; PERFORMANCE-STANDARDS.md P1 row and `site/format.js` budget
- [X] T013 Format column in `scripts/bench.js`; bench alternating with main
- [X] T014 docs-steward maintain mode for `.documentation/project.json`, `root` back to `"."`
- [X] T015 `npm test` from the root, PR with bundle sizes, bench tables and release note, CI green, demo plan

## Phase 7: Convergence

- [X] T016 Assert over the whole SC-001 set that every non-blank line keeps its text apart from leading and trailing whitespace, in order, so every comment keeps its text and line partner, in `test/format.test.js` per SC-002, FR-002 (partial)
