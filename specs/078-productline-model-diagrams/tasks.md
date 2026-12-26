# Tasks: The Model aspect, second slice, pull request A: the drawing

**Input**: [spec.md](spec.md), [plan.md](plan.md), [data-model.md](data-model.md), [parity.md](parity.md)

Paths are below `products/productline/app/` unless they start with `specs/`, `scripts/` or `.documentation/`.
Tests come before the code they check.

## Phase 1: Setup

- [ ] T001 Record the hash of every file in `dist/` and `dist-frontline/` built from `main` (FR-005)
- [ ] T002 [P] Add failing samples of a dynamic and a static engine import to `scripts/check-engine-rule.mjs`, then the rules in `eslint.config.js` (FR-002)
- [ ] T003 [P] Add the new hooks to both lists in `vite.config.ts` and to `scripts/app-suites.js` (FR-005)

## Phase 2: Foundational

- [ ] T004 [P] Test, then write `src/lib/model/side.ts`: the address and the side it shows, `data-model.md` `Address.side` (FR-035)
- [ ] T005 [P] Test, then write `src/lib/model/board-view.ts`: which diagrams a model has, the engine's options, the download's name, `data-model.md` `View.diagram` (FR-012, FR-017)
- [ ] T006 [P] Test, then write `src/lib/model/board-lines.ts`: lines of a box, box at the caret, lines followed while behind, the box after a rename, `data-model.md` `View.selected` (FR-020, FR-022)
- [ ] T007 [P] Test, then write `src/lib/model/board-trace.ts`: lineage and the words of the trace line (FR-021)
- [ ] T008 [P] Test, then write `src/lib/model/board-zoom.ts`: scale for a mode, limits, the wheel's axis, `data-model.md` `View.zoom` (FR-013)
- [ ] T009 [P] Test, then write `src/lib/model/starter.ts` against the text in eventline's `playground.js` (FR-018)
- [ ] T010 Test that `render` leaves the shared model unchanged in `test/board-view.test.ts` (FR-006)
- [ ] T011 `loadEngine` in `src/lib/eventline-app.ts` with its types (FR-001, FR-002, FR-003)

## Phase 3: User Story 1 - See the model while writing it (P1)

**Goal**: the event model beside the text.
**Independent test**: the boxes of `billing.dsl` equal those of the command-line tool.

- [ ] T012 [US1] The last model read with its text, the starter draft and the side kept in the address, in `src/hooks/use-project.ts` (FR-010, FR-011, FR-018)
- [ ] T013 [US1] `src/components/model/ModelBoard.tsx` and `BoardCanvas.tsx`: the drawing, its empty, behind and failed states (FR-010, FR-011, FR-015)
- [ ] T014 [US1] `src/components/model/ModelPage.tsx` with the lazy drawing, in `src/pages/Project.tsx` (FR-003)
- [ ] T015 [US1] `e2e-productline/drawing.spec.ts`: scenarios 1 to 7 (FR-061)

## Phase 4: User Story 2 - Go between a box and its lines (P1)

**Goal**: selection from either side.
**Independent test**: press `refundInvoice`; click in `InvoiceStatus`.

- [ ] T016 [US2] `src/hooks/use-model-view.ts`: the selected box and the shown side in one place (FR-022, FR-024)
- [ ] T017 [US2] Marked lines, the name in them, the caret reported and reveal in `src/components/model/ModelEditor.tsx` (FR-023)
- [ ] T018 [US2] Tracing, keys and names of boxes in `BoardCanvas.tsx` (FR-021)
- [ ] T019 [US2] `e2e-productline/drawing-lines.spec.ts`: scenarios 1 to 9 (FR-061)

## Phase 5: User Story 3 - Choose the diagram and how it is shown (P1)

**Goal**: four diagrams, zoom, loose ends, light board, download.
**Independent test**: each diagram, control and key.

- [ ] T020 [US3] The tabs and tools in `ModelBoard.tsx`, the preferences in `src/lib/preferences.ts`, `data-model.md` `Choices.looseEnds` and `Choices.lightBoard` (FR-012 to FR-017)
- [ ] T021 [US3] `e2e-productline/drawing-tools.spec.ts`: scenarios 1 to 8 (FR-061)

## Phase 6: User Story 4 - Room for the text or for the drawing (P2)

**Goal**: the edge, Hide text and the side switch.
**Independent test**: drag, reload, hide, switch, reload, Back.

- [ ] T022 [US4] The edge and Hide text in `ModelPage.tsx`, `data-model.md` `Choices.split` and `Choices.textHidden` (FR-030 to FR-032)
- [ ] T023 [US4] `src/components/productline/SideSwitch.tsx` on both sides in `Project.tsx` (FR-033, FR-035, FR-036)
- [ ] T024 [US4] `e2e-productline/layout.spec.ts`: scenarios 1 to 7 and the five widths (FR-034, FR-061)

## Phase 7: Polish

- [ ] T025 The drawing's chunk and its 80 kB limit in `scripts/check-route-weights.mjs` (FR-004)
- [ ] T026 `pl:board` and its budget in `e2e-productline/drawing-timing.spec.ts` (SC-001, SC-002)
- [ ] T027 axe with the drawing in both themes in `e2e-productline/accessibility.spec.ts` (FR-061)
- [ ] T028 `PERFORMANCE-STANDARDS.md` through docs-steward in maintain mode, plan hash sent first
- [ ] T029 Compare every file of `dist/` and `dist-frontline/` with T001 (FR-005)
- [ ] T030 Walk pull request A's rows in `specs/078-productline-model-diagrams/parity.md` in both apps, with pictures beside the mock (FR-062)

## Phase 8: User Stories 5 and 6 (PR B)

**Goal**: one context at a time, a name wherever it is, and links between diagrams.
**Independent test**: open Stock from the overview of the generated large model, then find `addShipment`; follow a link in `billing.dsl`.

- [ ] T031 [P] `scripts/make-model-large.mjs` and its fixture (SC-003)
- [ ] T032 [P] Tests, then `src/lib/model/contexts-view.ts` (FR-040 to FR-042)
- [ ] T033 [P] Tests, then `src/lib/model/name-facts.ts` (FR-044)
- [ ] T034 [P] Tests, then the options and link targets in `src/lib/model/board-view.ts` (FR-043)
- [ ] T035 `src/components/model/use-places.ts` and the view's new fields, `data-model.md` View
- [ ] T036 [US5] `ContextBar.tsx`, `ContextOverview.tsx` and `NamePanel.tsx` in `src/components/model/`
- [ ] T037 [US6] Links in `src/components/model/BoardCanvas.tsx` and the toggle in `ModelBoard.tsx`
- [ ] T038 `e2e-productline/contexts.spec.ts` with SC-003, `links.spec.ts`, and axe with the overview, the list, one context and links (FR-061)
- [ ] T039 One word for the drawing, one message for an empty model, and the saved state heard once
- [ ] T040 docs-steward in maintain mode, plan hash sent first
- [ ] T041 Walk pull request B's rows in `parity.md`, with pictures beside the mock (FR-062)

## Phase 9: User Story 7 (PR C)

**Goal**: what eventline's checks find, how to fix it, and where it is.
**Independent test**: compare the list with `eventline-axi validate` for each profile.

- [ ] T042 [P] Tests, then `src/lib/model/findings.ts` (FR-050, FR-052)
- [ ] T043 [US7] `src/components/model/use-findings.ts` and `Findings.tsx`, with each rule's fix and docs link (FR-051, FR-053)
- [ ] T044 [US7] The marks in `FindingMarks.tsx` and the badges in `BoardCanvas.tsx` (FR-052)
- [ ] T045 [US7] From a finding to its lines and box in `use-places.ts`
- [ ] T046 Tests, then another model pasted over the last opens as a new one, in `contexts-view.ts` (FR-041)
- [ ] T047 `e2e-productline/findings.spec.ts`, and axe and the five widths with the findings open (FR-061)
- [ ] T048 docs-steward in maintain mode, plan hash sent first
- [ ] T049 Walk pull request C's rows in `parity.md` (FR-062)

## Pull request D: the mock's look, on both sides

- [ ] T050 `src/styles/productline.css`, imported by `src/pages/Project.tsx` (D7, D13, D14, FR-064)
- [ ] T051 `e2e-productline/accessibility.spec.ts`: every panel, menu, dialog and message of Architecture at 1440 and 390 px, the Model, and a button that is on under the pointer, all in both modes (FR-065)
- [ ] T052 Both sides beside the build before it, at 1280 and 390 px: the layout and the lines of text (D12, FR-065)
- [ ] T053 The builds of archline and frontline are the same as before (FR-065)
- [ ] T054 docs-steward in maintain mode, plan hash sent first
- [ ] T055 `src/hooks/use-mode.ts`, `ModeButton.tsx`, the script in the head, and `e2e-productline/modes.spec.ts` (D14, FR-066)

## Dependencies

Phase 2 blocks every story.
US2 and US3 need US1's drawing; US4 needs US1's page; US3 and US4 do not need each other.
T002 to T009 touch different files and can run together; within a story the tasks run in order.

## Strategy

US1 is the smallest useful step.
The pull request holds all four stories, because a drawing without zoom or lines is less than what eventline's app gives today.
