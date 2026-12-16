# Tasks: Bring the event model board back within its P0 budget on models with many boundaries

**Input**: `specs/028-board-outline-crossings/`
**Tests**: `npm test` (with `test/board-crossings.test.js` unchanged), and the one-off comparison script of FR-003 (scratch area, not committed), whose main-side recordings are taken before any change.

## Phase 1: Setup

- [ ] T001 Run `npm test` and `node scripts/build-site.js` on the branch before changes; record the test count, confirm the site build is clean and record main's exact gzip bytes of `site/eventline.js`
- [ ] T002 Write the comparison script and its `renderBoard` and `renderGraph` recording hook (research R5) in the scratch area, and record main's side: direct renders of every FR-003 input, kind, format, theme and option, through `lib/` and through `site/eventline.js`, plus one `npm test` run with the hook
- [ ] T003 Keep the three main-side bench runs of plan.md as the "before" tables (FR-007)

## Phase 2: User Story 1 - Large board within budget (P1)

- [ ] T004 [US1] In `lib/diagram/geometry.js`: `gridOf` stores each bracket's rectangle once; `outlineCrossings` counts without allocation per segment; `bracketExcess` counts crossings only for brackets within the route's horizontal extent (FR-001, research R2)
- [ ] T005 [US1] In `lib/diagram/geometry.js`: banded obstacle set for `placeLabels` and `placeText`, read by `blockers` in today's order (FR-002, research R3)
- [ ] T006 [US1] In `lib/diagram/board.js` `grid()`: taken cells as one array per lane; `insert` splices (FR-002, research R4)
- [ ] T007 [US1] Update the budget blocks of every changed function, with CC and coverage from `node scripts/measure.js` (FR-005)

## Phase 3: User Story 2 - System diagrams (P2)

- [ ] T008 [US2] Run the bench three times on the branch; check SC-001 to SC-003 on all six rows
- [ ] T009 [US2] Add the SC-003 result line to `specs/027-deployment-speed/spec.md` (FR-008)

## Phase 4: Polish

- [ ] T010 Run `node scripts/build-site.js`; confirm only `site/eventline.js` changes and its exact gzip growth is at most 300 bytes (FR-004, SC-005)
- [ ] T011 Run the comparison script on the branch side and confirm 0 differing outputs (FR-003, SC-004)
- [ ] T012 Update `PERFORMANCE-STANDARDS.md` as FR-006 lists: board and edit loop rows "Pass" with the remaining superlinear step and #133, deployment row, bundle row with the owner exception, note on the board share of `deploy ms`
- [ ] T013 Run `npm test` and the quickstart; open the PR with the bench tables and machine, comparison summary, exact bundle bytes and audit rows; no version bump
