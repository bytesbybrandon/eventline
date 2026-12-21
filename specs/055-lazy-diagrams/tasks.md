# Tasks: Load diagram kinds on demand

**Input**: `specs/055-lazy-diagrams/`
**Tests**: in `products/eventline/test/site.test.js` and `test/playground.test.js`; paths are under `products/eventline/` unless they start with `specs/`.

## Phase 1: Setup

- [X] T001 Run `npm test` from the root, record `site/eventline.js` gzip, and run `node scripts/bench.js` on main before changes

## Phase 2: Foundational

- [X] T002 Move `layoutLayered` and `renderGraph` with their budget blocks into `lib/diagram/graph.js`; `svg.js` exports the helpers; `lib/diagram/index.js` takes `renderGraph` from `graph.js`; `npm test` unchanged (FR-015)
- [X] T003 `scripts/build-site.js`: terser required in `main()`; `bundle()` takes `share`, publishes `window.<global>.modules`, returns `{ code, bundled, external }`, fails on an unbundled share path; `module.exports` and `require.main` guard; header line for `site/diagrams.js` (FR-001, FR-003)
- [X] T004 Fixture `test/fixtures/links-flow.dsl`: regions, contexts, an `@link` to a non-board diagram and a flow

## Phase 3: User Story 1 - The landing page loads less (P1)

- [X] T005 [US1] Tests: budgets 62,000 and 8,500; main alone draws the board without links for every example and throws `NOT_LOADED` for every other kind, links on, Mermaid and DOT; module lists of both bundles from `bundle()`, in `test/site.test.js` (FR-010, FR-012)
- [X] T006 [US1] Main bundle stubs (`system.js`, `graph.js`, `export.js`) in its own externals map, six shared modules; `scripts/diagrams-entry.js`; write `site/diagrams.js`; `node scripts/build-site.js` (FR-001 to FR-003)

## Phase 4: User Story 2 - Every other tab draws the same (P1)

- [X] T007 [US2] Tests: after loading `site/diagrams.js`, every kind of every example and the fixture renders as `lib/` in three formats with links on and off, same error codes, `check()` equal in every profile, in `test/site.test.js` (FR-011)
- [X] T008 [US2] Tests in `node:vm` with fake DOM objects: the loader (shared promise, existing global, retry flag, `onload` without the global is a failure), in `test/playground.test.js` (FR-006)
- [X] T009 [US2] `loadDiagrams` in `site/playground.js`, exposed on `EventlinePlayground`
- [X] T010 [US2] Tests: `drawBoard` with no request for the board without links, loading then drawing a non-board tab, one redraw for several edits during a slow load, the SVG download waiting then downloading, `drawStatic` waiting, in `test/playground.test.js` (FR-005, FR-007, FR-009)
- [X] T011 [US2] `drawBoard(fromEdit)` with `render()` and `check()` caught apart, pending-redraw flag, `setText` passes `fromUser`; SVG download; `drawStatic`, in `site/playground.js`
- [X] T012 [US2] Tests: `findings()` async with `loadDiagrams('../', true)` and `showReview` awaiting it; then the change in `site/app/practice-ui.js` (FR-007)

## Phase 5: User Story 3 - Links still work (P1)

- [X] T013 [US3] Tests: links on with the board waiting then drawing; the `Loading link checks…` findings line replaced by the findings, in `test/playground.test.js` (FR-008); covered in code by T011

## Phase 6: User Story 4 - A failed load says so (P2)

- [X] T014 [US4] Tests: the failure text in the board area, the skip text in the findings, no request on an edit after a failure, one on a tab click (FR-006, FR-008); covered in code by T009 and T011

## Phase 7: Polish

- [X] T015 Budget text: `PERFORMANCE-STANDARDS.md`, `docs/ARCHITECTURE.md`, `specs/constitution.md` Principle IV and sync report (1.3.0); `scripts/bench.js` prints `site/diagrams.js` (FR-013)
- [X] T016 docs-steward maintain; `.documentation/project.json` root back to `"."`
- [X] T017 `node scripts/build-site.js`; `npm test` from the root; `node scripts/bench.js` alternating main and branch (FR-014)
- [ ] T018 PR to main with the release note, sizes and bench tables; watch CI
- [ ] T019 Demo plan at `scratchpad/demo-196/plan.json` with a playwright request log
