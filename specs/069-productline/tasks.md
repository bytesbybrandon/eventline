# Tasks: The project store (lane C1)

**Input**: `specs/069-productline/`
**Tests**: in `products/productline/test/`, one file per source file, plus `contract.test.js` and `paper.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` at the root before changes
- [X] T002 Create `products/productline` (package `productline-project`, private, AGPL-3.0-only, type module, measure field with `src/` at P1), `LICENSE`, `.gitignore`, `src/index.js`, `test/fixtures/billing.dsl` and `test/helpers.js` (fake storage, clock, scheduler, ids, the parser); run `npm install` and check the lockfile diff and bin file modes

## Phase 2: Foundational

- [X] T003 Tests: record shape checks (`v` above 1 is `newer`, bad fields are `damaged`, a `drawn` while the text draws is not damage), defaults, `sameText`, `fnv1a`, the name rule and the empty-model check, in `test/record.test.js`
- [X] T004 Build `src/project/record.js`
- [X] T005 Tests: `drawable`, `openArchitecture` in order (text, then `drawn`, then none; gate before `decodeDocument`, including `C: InvoiceStatus (10 rps)`; `unplaced`), timeline checks through `decodeDocument`, and `burstEntry` (one entry, none from `source: null`, none when the text does not draw), in `test/architecture.test.js`
- [X] T006 Build `src/project/architecture.js`

## Phase 3: User Story 2 - Open the models I already have (P1)

- [X] T007 [US2] Tests: US2 1 to 5 (list by name and date, edits seen by eventline's store, Architecture kept through eventline's edit and rename, finished practice read-only, running or paused refused), and the edge cases "Duplicated in eventline's app", "Edited in eventline's app" and "Project deleted in another tab", in `test/contract.test.js` with eventline's `store.js` loaded unchanged; also `modelName` and list order equal to eventline's on the same storage
- [X] T008 [US2] Build `src/project/store.js`: `list`, `open`, `create`, `duplicate`, `remove`, `meta`, `setMeta`

## Phase 4: User Story 4 - Use only what I need (P1)

- [X] T009 [US4] Tests: US4 1, 3, 4 and 5 (no `project` field, default text on, hide and show keep parts, a hidden aspect not shared), FR-010 and `practice` refused, in `test/store.test.js`
- [X] T010 [US4] Build `turnOn` and `hide` in `src/project/store.js`

## Phase 5: User Story 6 - Keep two tabs in step (P2)

- [X] T011 [US6] Tests: the write merge per part (texts by `rev`, name and `on` this tab wins, positions per box, timeline removed and appended by `id`, `drawn` recomputed and dropped), the conflict result, `keepMine` and `loadTheirs`, and the edge cases "Storage full or blocked", "Saved by a newer productline" and "A damaged `project` field" with `discardProject`, in `test/store.test.js`
- [X] T012 [US6] Build `write`, `keepMine`, `loadTheirs` and `discardProject` in `src/project/store.js`

## Phase 6: User Story 1 - One model, seen everywhere (P1)

- [X] T013 [US1] Tests: US1 2 to 6 at the store level (choices and positions stay, a half-typed line keeps `drawn`, a reload opens from `drawn`, a deleted read model's cache line stays and is flagged, a burst is one undo step and one timeline entry), `external(record, changedParts)` for US6 2 and 4 and FR-023, the burst endings of FR-019 and the 100-step limit, on the fake scheduler, in `test/history.test.js`
- [X] T014 [US1] Build `src/project/history.js`

## Phase 7: User Story 5 - Share and take my work with me (P2)

- [X] T015 [US5] Tests: US5 1, 2, 3 and 6 (`#play=` read by eventline's `parseAddress`, `#share=` round trip without the timeline, a link that equals a saved project, archline `#m=` through `decodeShare`), `#project=`, the `empty` reason, view parameters ignored, the 6,000-character flag and the 1 MB refusal, in `test/links.test.js`
- [X] T016 [US5] Build `src/project/links.js`
- [X] T017 [US5] Tests: US5 4 and 5 (project file round trip creates a new project, `.dsl` and `.arch` pair by name, a `.arch` alone refused), the command-line file names, and archline's exported JSON through `decodeDocument`, in `test/files.test.js`
- [X] T018 [US5] Build the file functions in `src/project/files.js`

## Phase 8: User Story 3 - Bring in my archline design (P1)

- [X] T019 [US3] Tests: US3 1 to 6 (the offer, a new project with every part and `archline.document` unchanged, added to the matching project, a different text is a new project, the fingerprint hides and returns the offer, a refused document creates nothing), the untouched baseline, FR-040's practice, most-recent and hidden-Architecture rules, and a document that fails only the gate brought in with its error, in `test/files.test.js`
- [X] T020 [US3] Build `archlineOffer` and `bringIn` in `src/project/files.js`

## Phase 9: Paper test and polish

- [X] T021 The paper test, one step per row, in `test/paper.test.js`
- [X] T022 CI: the `products/productline` measure step and its disclosure packages entry in `.github/workflows/ci.yml`
- [X] T023 Run `npm run measure` in `products/productline` (`--max-cc 12 --max-crap tier`, no allow list) and fix any function over its limit
- [X] T024 Write `products/productline/README.md` through docs-steward in maintain mode, after the owner approves its plan
- [X] T025 Run `npm test` at the root and the quickstart

## Scenario map

| Scenario | Test file |
|---|---|
| US1 2 to 6 | `history.test.js`, `architecture.test.js` |
| US2 1 to 5 | `contract.test.js` |
| US3 1 to 6 | `files.test.js` |
| US4 1, 3, 4, 5 | `store.test.js`, `links.test.js` (5) |
| US5 1 to 6 | `links.test.js` (1, 2, 3, 6), `files.test.js` (4, 5) |
| US6 2 to 4 | `store.test.js` (2, 3), `history.test.js` (2, 4) |
| Edge cases | `architecture.test.js` (empty model, first words, not parsing, archline-only error, invalid `.arch` text), `store.test.js` (storage, newer, damaged), `contract.test.js` (deleted, duplicated, edited in eventline) |
| Paper test | `paper.test.js` |

## Dependencies

- T002 before everything; T004 before T006 and T008; T006 before T012, T014, T016 and T018; tests before their implementation; Phase 9 last.

Totals: 25 tasks; setup 2, foundational 4, US2 2, US4 2, US6 2, US1 2, US5 4, US3 2, polish 5.
