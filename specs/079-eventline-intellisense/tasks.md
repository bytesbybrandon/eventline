# Tasks: Completion that knows where the caret is

## PR A: places and names (User Story 1)

- [x] T001 [US1] The parser as the judge, `test/completion-places.test.js`: every suggestion at every word of every example and of one model with every place (SC-001, FR-002)
- [x] T002 [US1] `statementAt` and `placeAt` in `products/eventline/site/app/complete.js`, as data-model.md's `Places` lists them (FR-001)
- [x] T003 [US1] `SOURCES`, one entry per place, and `suggest` over them (FR-001, FR-005, FR-006, FR-008)
- [x] T004 [US1] `namesFrom` with lines, keys, fields and contexts; `namesAt` for half-typed text, tested at 98% (FR-007, SC-002)
- [x] T005 [US1] `editor.js` passes its parser and shows where a name is declared (FR-010 for names, FR-030, FR-031)
- [x] T006 [US1] The bench column, the measured path and its tier (SC-003, SC-005)
- [x] T007 [US1] PERFORMANCE-STANDARDS.md through docs-steward
- [x] T008 [US1] productline's editor suite and page weight, the pull request, and a demo in both apps (SC-006)

## PR B: annotations and the word table (User Story 2)

- [x] T009 [US2] The table in `lib/keywords.js`, data-model.md's `One entry of the annotation table`; the rules and the parser read their values from it, and completion its usual types and the words that stand only outside a context (FR-003, FR-004, FR-012)
- [ ] T019 [US2] Four review findings: a top-level name that a context also defines, an event list with no indentation, a dotted read model in a guard, and a "{" in a note in a context's header
- [ ] T018 [US2] The sentences in their own file, loaded after productline's page, with the main script's growth measured before anything is cut (FR-014, SC-006)
- [ ] T010 [US2] The places after `@` and in an annotation, with FR-022's list and FR-023's names from the model
- [ ] T011 [US2] Explanations in eventline's app (FR-010, FR-030)
- [ ] T012 [US2] The generated docs tables, LANGUAGE.md shorter than before (FR-011)

## PR C: productline (User Story 3)

- [ ] T013 [US3] frontline's data file, data-model.md's `An extension's annotations`, read by its own rules (FR-024)
- [ ] T014 [US3] The build's one exception and its check (FR-025)
- [ ] T015 [US3] Explanations and half-typed names in `ModelEditor.tsx`, and the test against the published parser

## PR D and E: help and fixes (User Stories 4 and 5)

- [ ] T016 [US4] `explain`, F1 while the editor has focus, and a button that works on a phone (FR-013)
- [ ] T017 [US5] `fixFor` for two rules, with FR-041's test on a repeated event that is alone in its branch (FR-040)

## Order

PR A, B, then C after spec 078's first pull request; D and E need only A.
The first useful increment is PR A.
