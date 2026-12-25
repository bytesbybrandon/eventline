# Tasks: Draw a large eventline model one context at a time

**Input**: `specs/072-eventline-context-view/`
**Tests**: test-first, as the spec's acceptance scenarios and success criteria require; paths below are under `products/eventline/` unless they start at the repository root.

## Phase 1: Setup

- [X] T001 Run `npm test` from the repository root, `npm run measure` in `products/eventline`, and `node scripts/bench.js` three times; keep the bench tables and the gzip sizes of `site/eventline.js` (52,645) and `site/diagrams.js` (4,884) for the PR
- [X] T002 Add `test/diagram-goldens.test.js` and its hash file `test/fixtures/diagram-goldens.json`: a SHA-256 of every diagram for every model in `examples/` times every kind, format and theme, written with `UPDATE_GOLDENS=1` on the unchanged code, and commit both before any diagram code changes (SC-003)
- [X] T003 [P] Move `specs/072-eventline-context-view/research/large-model.js` to `test/fixtures/large-model.js`, with a header that names only the reference mock's generator, and test that it parses to 20 contexts and 240 commands (FR-013)

## Phase 2: Foundational

- [X] T004 Tests in `test/context-view.test.js` for the shared functions: `contextNames` order, `contextInfo` per `data-model.md` Context name.description, Context name.role and Context name.publishes, `contextOf` per `data-model.md` Event context (recorded first by line, declared only while unrecorded, outside, blank, worker, `Context.Name` and an ambiguous bare name), `contextTies` per `data-model.md` Tie.order with an outside end, and `largeModel` on the large fixture and a small model
- [X] T005 Add `contextNames`, `contextInfo`, `recordLines`, `contextOf` (names resolved with `lib/scopes.js` `find`), `contextTies`, `largeModel` and the `OUTSIDE` constant (`data-model.md` Context name.OUTSIDE) to `lib/summary.js`, each with a budget block, and export `contexts`, `contextOf` and `contextTies` from `lib/index.js`
- [X] T006 Tests in `test/context-view.test.js` for `checkContext`: `NO_CONTEXTS`, `UNKNOWN_CONTEXT` with and without a near name, case-sensitive match, unique names in first-block order, and `CONTEXT_LINKS` for `{ context, links: true }`, each with the spec's FR-005 and FR-010 message
- [X] T007 Add `checkContext(model, opts)` to `lib/diagram/index.js` using `@productline/kernel/nearest`, call it once in `render`, and pass `opts` to `BUILDERS[kind](model, opts)`, with no new branch in `render`

## Phase 3: User Story 1 - Draw one context of a large model (P1)

**Goal**: `diagram eventmodel --context X` draws one context, with other contexts' elements marked, never missing.
**Independent test**: the narrowed boards of the large fixture and of the small cross-context model of `research/narrow-probe.js`.

- [X] T008 [US1] Tests in `test/context-view.test.js`: the narrowed board holds exactly FR-003's set (timer boxes, profile to-do read models and repeats included); an event recorded only in Catalog is a dashed `recorded in Catalog` box (`data-model.md` Board node additions.elsewhere) and `(recorded in Catalog)` in a checks note; `Management.ShortUrls` is `in Management`; a policy's command of another context is `in Payments`; outside-any-context marks; box ids equal the whole board's (FR-007); no `assumed`, `not declared` or `not modeled` for anything another context states (SC-002); the heading `Shop · event model · Stock` (`data-model.md` Board node additions.context); the legend item only when present (`data-model.md` Board node additions.legend); the whole board unchanged; the model object unchanged after narrowing
- [X] T009 [US1] Tests in `test/context-view.test.js` for the cache (`data-model.md` Cache key): a narrowed render with `showUnused` true and with false never returns the whole board, and a whole render after a narrowed one is the whole board
- [X] T010 [US1] Add `selectionOf` (`data-model.md` Selection.context) and thread `part` through `buildBoard`, `layoutBoard`, `commandGroups`, `orderCommands`, `placeViews`, `placePolicies`, `placeUnusedWorkers` and the slice loop in `lib/diagram/board.js`; put the context in both `key` and `fullKey`, and call `checkContext` in `buildBoard` before the cache
- [X] T011 [US1] Add `elsewhereOf`, `foreignEvent`, `placeForeignSources`, `foreignElement` and the `h.mark` lookup in `lib/diagram/board.js`; use them in `placeViews`, `readModel`, `placeReads`, `placeRuleCommand`, `placeDecides` and `checkLabel`; add `elsewhere` to `dashFlags`; set the board's `context`
- [X] T012 [US1] Add `isDashed` and `boardHeading` to `lib/diagram/svg.js`, use them in `shape`, `renderBoard` and `boardToGraph` (in `lib/diagram/board.js`), and add the `stated in another context` legend item to `legendItems`
- [X] T013 [US1] SC-001 test in `test/context-view.test.js`: on the large fixture, the medians of nine renders on fresh parses after a warm-up, for the whole board and for Stock, Messages and Customers: each narrowed median at most a fifth of the whole, each width at most a tenth; if a width exceeds a tenth once the marks are drawn, stop and report instead of loosening SC-001
- [X] T014 [US1] Add `--context <name>` to `diagram` in `bin/eventline-axi`, and print `render`'s context errors with exit 1 and nothing written in `lib/commands/diagram.js` `run`; CLI tests in `test/cli-commands.test.js` for a known name, `Stok`, `stock`, no contexts, `--links`, `--context` given twice (the last wins), and `validate` and `parse` refusing `--context` as an unknown option (FR-004)

## Phase 4: User Story 2 - See every context and its ties (P1)

**Goal**: `contexts <file>` lists every context with its counts and ties, and the context map agrees.
**Independent test**: `contexts` in three formats on the large fixture and small models, against the context map.

- [X] T015 [P] [US2] Tests in `test/context-view.test.js` for `contexts(model)` per `data-model.md` Context overview row.name, .role, .description, .commands, .readmodels, .events, .uses and .usedBy: first-block order, a context opened twice in one file, the outside row last and in other rows' lists only through an event, and the map's pairs equal to the rows' pairs
- [X] T016 [US2] Add `contexts(model)` to `lib/summary.js` with a budget block
- [X] T017 [US2] Split `contextMap` in `lib/diagram/system.js` into `mapNodes` (one node per name, counts of all blocks), `mapEdges` (from `contextTies`, no outside end, today's order, dashed by the union of `publishes`) and `aroundContext`; tests for several edges in order and a context opened twice (FR-009a)
- [X] T018 [P] [US2] Test in `test/folder.test.js`: a folder model whose context spans two files gives one `contexts` row and one context map node, with role and description by file order
- [X] T019 [US2] Add `lib/commands/contexts.js` and the `contexts <file>` command in `bin/eventline-axi`, with `uses` and `usedBy` joined by `, ` in TOON and text and arrays in JSON, and the empty case (`[]` in JSON) with the hint on stderr
- [X] T020 [US2] Tests in `test/toon-output.test.js`: the `contexts` table is valid TOON with the outside row, a description with a comma and a quote, a `uses` cell of several names and an empty cell, matching `contracts/cli.md`

## Phase 5: User Story 3 - Find where a name lives (P2)

**Goal**: `deps` names the entity's context.
**Independent test**: `deps` on a command, read model, event and worker of the large fixture.

- [X] T021 [P] [US3] Tests in `test/cli-commands.test.js` and `test/toon-output.test.js`: `deps` prints `context` after `kind` for FR-012's cases, blank with no contexts, and stays valid TOON
- [X] T022 [US3] Add the `context` field to `lib/commands/deps.js` from `contextOf`, called once outside `run`'s branches so its allowlisted score does not rise

## Phase 6: User Story 4 - Other diagrams of one context (P2)

**Goal**: the context map, system context and flow diagram narrow, and `diagrams --context` writes them all.
**Independent test**: each kind with `--context` on the large fixture and on a model with flows.

- [X] T023 [US4] Tests in `test/context-view.test.js`: `contextmap` keeps X, the contexts with an arrow to or from X and those arrows only; `context` keeps the system box titled with X, the actors and services with a command of X and the outside systems issuing one, with no "no commands" edge and no "depends on" system; `flow` keeps flows with a step in X and throws `NO_FLOWS` when none has one
- [X] T024 [US4] Add `aroundContext` use to `contextMap`, `keepIssuers` and the heading to `context`, and `(model, opts) => require('./flow').flow(model, opts)` in `BUILDERS` in `lib/diagram/system.js`; add `flowsOf` and the narrowed `flow` in `lib/diagram/flow.js`
- [X] T025 [US4] Make the `BUILDERS` stub in `scripts/build-site.js` forward `arguments`; tests in `test/site.test.js` that `window.eventline.contexts()` works from `site/eventline.js` before `site/diagrams.js` loads, and that a narrowed context map, system context and flow draw once it has
- [X] T026 [US4] Add `--context` to `diagrams` in `bin/eventline-axi` and to `runAll` in `lib/commands/diagram.js`, writing into `-o` when given (`getOptionValueSource('out')`) and else `diagrams/<context>/`; CLI test for both, for the skipped flow diagram, and for `diagrams --context X --links` exiting 1 with nothing written (FR-010)

## Phase 7: User Story 5 - A large model points to its contexts (P3)

**Goal**: the home view, counts and a stderr note point a large model's reader to `--context`.
**Independent test**: the home view and `diagram` on the large fixture and a small model.

- [X] T027 [US5] Tests in `test/cli-commands.test.js`: `counts` has `contexts` (unique names) in the home view and `parse`; the large fixture's home view has the contexts table and hint, and its JSON has `counts.contexts` and `contexts`; `diagram eventmodel` and `diagrams` without `--context` print one `note:` line and exit 0; a small model's home view is unchanged but for the count
- [X] T028 [US5] Add `contexts` to `summarize` and `countLines` in `lib/summary.js`, the table, hint and JSON field to `printHome` in `bin/eventline-axi`, and the note to `run` and `runAll` in `lib/commands/diagram.js`
- [X] T029 [P] [US5] Add the `contexts` line to the counts sample in `site/index.html`

## Phase 8: Polish

- [ ] T030 Add a narrowed-board row on the large fixture to `scripts/bench.js`
- [ ] T031 [P] Document `--context`, `contexts`, the `deps` context, the counts and the note in `EVENTLINE-AXI.md`; the marks, the legend item and one context's drawing in `docs/LANGUAGE.md`'s contexts section; a "One rule" bullet in `docs/ARCHITECTURE.md`; one sentence per line, no em dashes
- [ ] T032 Run the docs-steward skill in maintain mode, send the team lead its plan hash and exact edits, wait for the owner's approval, and set `.documentation/project.json`'s root back to `.` before committing
- [ ] T033 Run `node scripts/build-site.js` and confirm `site/assets/eventmodel.svg` has no diff; confirm every function in the plan's "P0 functions changed or added" list carries a budget block measured after the change; run `npm test` (the goldens of T002 unchanged), `npm run measure` (no allowlisted value raised, no new entry, or a recorded why), and `node scripts/bench.js` before and after; check the 5% gate on the whole-model parse, check and board by PERFORMANCE-STANDARDS.md's median of 50 alternating runs of main and the branch; record both bench tables and both bundle sizes before and after
- [ ] T034 Walk `quickstart.md`, prepare the demo for the team lead (plan.json steps with real output, a small `.dsl` model, playground steps on a locally served build), open the PR to `main` with the release note in its body and no version bump, and watch CI with `gh pr checks --watch`

## Dependencies

- T001 and T002 first, T002 committed before T007, T010 to T012 and T017.
- T003 before every test that uses the large fixture (T004, T008, T013, T015, T021, T023, T027, T030).
- Foundational (T004 to T007) before every story.
- US1's T010 before T011 and T012; US2's T016 before T017 and T019; US4's T024 after T017 and T007.
- Within each story, its tests before its implementation.
- Polish after every story.

## Parallel examples

- Setup: T003 beside T001.
- US2: T015 and T018 together, before T016.
- US3: T021 beside US2's implementation, as it touches different files.
- US5: T029 beside T027.
- Polish: T031 beside T030.

## Strategy

- MVP: Setup, Foundational and US1, which together give `diagram eventmodel --context` with correct marks.
- Then US2 (the overview), US3, US4 and US5 in order, each ending with `npm test` green.

Totals: 34 tasks; Setup 3, Foundational 4, US1 7, US2 6, US3 2, US4 4, US5 3, Polish 5; 6 marked `[P]`.
