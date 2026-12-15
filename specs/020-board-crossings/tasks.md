# Tasks: Board arrows touch only their two ends, and arrow labels sit clear of arrows and boxes

**Input**: `specs/020-board-crossings/`
**Tests**: in `test/board-crossings.test.js` (new), `test/diagram.test.js` and `test/guarantee.test.js`.

## Phase 1: Setup

- [ ] T001 Run `npm test` and record `node scripts/bench.js` and `node specs/020-board-crossings/probe.js` before any change

## Phase 2: Spike (owner gate)

- [ ] T002 Route every named model (issue, examples, guarantee models; four rule sets; `showUnused` true and false) in index space with FR-003's shapes and FR-014's bracket outlines, and count arrows that cannot keep FR-001's bracket rule; if any remain, stop and report to the owner (R4)

## Phase 3: Foundational

- [ ] T003 Write `test/board-crossings.test.js` first: for every named model, rule set and `showUnused` value, check FR-001 (boxes with a 2 px tolerance, notes, bracket labels, bracket outline crossings) and FR-002 (labels against arrows, boxes, notes, brackets, bracket labels and each other) on `boardGeometry(board)`; confirm it fails on main once `boardGeometry` exists as today's geometry (FR-005, SC-001 to SC-003)
- [ ] T004 Create `lib/diagram/geometry.js` with `textW`, `nodeSize`, `noteLines` and the text box rule (FR-002 widths, 1.5 px halo) moved from `lib/diagram/svg.js`; `svg.js` imports them

## Phase 4: User Story 1 - Arrows touch only their ends (P1)

- [ ] T005 [US1] `gridOf(board)`: slots, gaps, channels and brackets in index space, with a budget block
- [ ] T006 [US1] `routeEdges(board, grid)`: the route shapes of FR-003 (later column through a channel with nearest-channel fallback, adjacent, straight, same-column down, return, tree), with a budget block
- [ ] T007 [US1] `assignTracks(routes, grid)`: tracks 8 px apart, 12 px from edges, 18 px above a labelled channel track, entry and exit points 8 px apart, shared exit stubs; gap widths and channel heights (FR-003, FR-004), with a budget block
- [ ] T008 [US1] `toPixels(...)` and `boardGeometry(board)`: column x, slot y with growth, box outlines, notes 20 px in under a `tree` line (FR-011), bracket outlines enclosing their inside arrows (FR-014), arrow paths of straight runs, with budget blocks
- [ ] T009 [US1] `renderBoard` draws boxes, notes, brackets and arrows from `boardGeometry`; `boardEdge` and `returnPath` leave the board path; `edgePath` and `edgeSvg` unchanged (FR-012); update its budget block

## Phase 5: User Story 2 - Labels clear of lines and boxes (P1)

- [ ] T010 [US2] Label placement in `geometry.js`: above the channel run (baseline 6 px above), sliding in 4 px steps, beside the vertical run for same-column and return arrows, above the line in the gap for straight neighbours, growing a column or gap when no place is free (FR-002, FR-004); bracket labels slide on their own row (FR-014)
- [ ] T011 [US2] `renderBoard` draws arrow and bracket labels at their placed positions

## Phase 6: User Story 3 - A test catches a regression (P2)

- [ ] T012 [US3] Add a deliberate-regression case to `test/board-crossings.test.js`: a hand-built geometry with an arrow through a box and a label on a line fails the checker with the arrow and label named
- [ ] T013 [US3] Update the `item-added` to `closeCart` assertion in "decides svg: dotted, routed by column, with a legend entry only when present" in `test/diagram.test.js` (FR-013); name any other changed assertion in the PR

## Phase 7: Polish

- [ ] T014 `docs/ARCHITECTURE.md` board section: arrows run in gaps and channels, labels sit above their runs, notes and brackets are avoided; one sentence per line, no em dashes (FR-010)
- [ ] T015 Run `npm test` (Mermaid, DOT, `<desc>` counts and `check()` unchanged, FR-006), `node --test test/guarantee.test.js` with no golden change (FR-007), `node scripts/build-site.js` (FR-009), `node scripts/bench.js` (FR-008, SC-005) and the probe after the change
- [ ] T016 Look at the twitter-pure, rate-limiter and issue-model boards in a browser and save screenshots to the scratchpad
- [ ] T017 Open the PR to main: release note, both bench tables, crossing counts before and after, each example's size before and after, no version bump, no co-author

## Dependencies

T001, then T002 (gate), then T003 and T004, then T005 to T009 in order, then T010 and T011, then T012 and T013, then T014 to T017.
