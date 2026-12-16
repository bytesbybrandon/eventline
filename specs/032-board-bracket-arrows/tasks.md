# Tasks: Stop the route search of board arrows that cannot keep the bracket rule

**Input**: `specs/032-board-bracket-arrows/`
**Tests**: `npm test` (with the new 2x case in `test/board-crossings.test.js`, written first and failing), and the #127 comparison script (scratch area, not committed), whose main-side recordings are taken before any change.

## Phase 1: Setup

- [X] T001 Run `npm test` on the branch before changes; record the test count and main's exact gzip bytes of `site/eventline.js` (50,607)
- [X] T002 Adapt the #127 comparison script and its recording hook (research R5) in the scratch area, with 2x and 3x added; record main's side: direct renders through `lib/` and through `site/eventline.js`, plus one `npm test` run with the hook
- [X] T003 Write the route-try counter and the hidden-row timer (research R4) in the scratch area; record main's route tries at 50x (36,047); keep plan.md's three main bench runs as the "before" tables (FR-007)

## Phase 2: User Story 2 - Know what the board does (P2, test first)

- [X] T004 [US2] In `test/board-crossings.test.js`, build the 2x bench model (research R3) and assert: with unused read models shown, exactly one arrow breaks the rule, by 2, and `excessFloor` for it is 2; with them hidden, it joins the no-crossing loop (FR-005); run it and see it fail on the missing export

## Phase 3: User Story 1 - No search for a route that cannot exist (P1)

- [X] T005 [US1] In `lib/diagram/geometry.js`: add `excessFloor` with its proof (research R1) and Performance & Risk Budget block (O(B + h·B)); export it (FR-003)
- [X] T006 [US1] In `routeEdges`: compute the floor once, after the first try that breaks the rule, and return `best` when `best.excess <= floor` (FR-001, research R2); update its budget block with CC and coverage from `node scripts/measure.js` (FR-006)
- [X] T007 [US1] Run `npm test`; the T004 case passes

## Phase 4: Polish

- [X] T008 Run `node scripts/build-site.js`; confirm only `site/eventline.js` changes; record its exact gzip bytes (SC-005)
- [X] T009 Run the comparison script on the branch side and confirm 0 differing outputs (FR-004, SC-003)
- [ ] T010 Run the bench three times on the branch and the hidden-row timer interleaved with main; check SC-001; run the route-try counter (SC-002); if the hidden rows vary beyond SC-001's tolerance, stop and report the numbers
- [X] T011 Add the sentence to the `boardGeometry` bullet of `docs/ARCHITECTURE.md` (FR-009, research R6)
- [ ] T012 Re-measure and update the board and edit loop audit rows of `PERFORMANCE-STANDARDS.md`, with the #133 note reworded to what remains (FR-008)
- [ ] T013 Run `npm test` and the quickstart; open the PR with the bench tables (shown and hidden) and machine, route tries, comparison summary, exact bundle bytes and audit rows; no version bump
