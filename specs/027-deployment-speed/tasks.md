# Tasks: Make the deployment diagram scale linearly with model size

**Input**: `specs/027-deployment-speed/`
**Tests**: `npm test`, and the one-off comparison script of FR-002 (scratch area, not committed), whose main-side recordings are taken before any change.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/build-site.js` on the branch before changes; record the test count and confirm the site build is clean
- [X] T002 Write the comparison script and its `renderGraph` recording hook (research R4, R5) in the scratch area, and record main's side: every fixed input of FR-002, five kinds, both themes, through `lib/` and through `site/eventline.js`, plus one `npm test` run with the hook

## Phase 2: User Story 2 - Deployment timing in the bench (P2)

- [X] T003 [US2] In `scripts/bench.js`: rename boundary names per copy (FR-004), add the `deploy ms` column and the `50x-shared` row, and accept `--write <file>` (FR-005)
- [X] T004 [US2] Run the new bench three times against main's `lib/` and keep the tables as the "before" side (FR-008)

## Phase 3: User Story 1 - Fast deployment diagram (P1)

- [X] T005 [US1] In `lib/diagram/svg.js` `layoutLayered`: compute barycenters once per distinct id into a `Map` before each layer sort and compare with it (FR-001)
- [X] T006 [US1] Add a Performance & Risk Budget block to `layoutLayered` and update `renderGraph`'s, with CC and coverage from `node scripts/measure.js` (FR-006)
- [X] T007 [US1] Run `node scripts/build-site.js`; confirm only `site/eventline.js` changes and its gzip growth is at most 100 bytes (FR-003, SC-005)
- [X] T008 [US1] Run the comparison script on the branch side and confirm 0 differing SVGs (FR-002, SC-004)

## Phase 4: Polish

- [X] T009 Run the bench three times and the 50x CLI timing three times on the branch; check SC-001 to SC-003
- [X] T010 Update `PERFORMANCE-STANDARDS.md` as FR-007 lists, with board and edit loop at 50x recorded as "Fail, superlinear (`outlineCrossings`), see #127"
- [X] T011 Run `npm test` and the quickstart; open the PR with the bench tables, CLI timings and machine, comparison summary and bundle size; no version bump
