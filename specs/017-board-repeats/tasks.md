# Tasks: Repeat a shared element on the board instead of drawing arrows backward in time

**Input**: `specs/017-board-repeats/`
**Tests**: in `test/diagram.test.js`, `test/links.test.js`, `test/playground.test.js` and `test/guarantee.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and record `node scripts/bench.js` before any change

## Phase 2: Foundational

- [X] T002 Split the shifting part of `grid.next()` into `g.insert(at)` and call it from `next()`, in `lib/diagram/board.js` (FR-003, R2)

## Phase 3: User Story 1 - No arrow runs back in time (P1)

- [X] T003 [US1] Tests in `test/diagram.test.js`:
  - no edge's source column is greater than its target column, for every example and the guarantee models under every rule set (FR-008, SC-003);
  - rate-limiter: `TierLimit` repeated left of `makeRequest`, `request-logged` repeated right of the automation, under `core` and `workshop` (SC-001);
  - the same-column return arrows of `makeRequest` and `ingestCharge` stay (SC-002);
  - the four probe models each get the repeat FR-001 names (SC-007);
  - the edge count equals main's, and a repeated edge keeps its kind and label (FR-001);
  - repeat node fields, sub-labels (`repeat`, `repeat · assumed`, no branch label) and `indent` (FR-002);
  - a source-side repeat gets its own new column even when its lane is free in the target's column, shared by repeats feeding the same target (FR-003);
  - repeats are not members of slices or boundary groups (FR-010);
  - `showUnused: false` leaves no backward arrow (FR-011; an orphan repeat cannot arise, so `pruneBoard` is unchanged).
- [X] T004 [US1] Add `repeatSub` and the `placeRepeats(g)` phase after `placeDecides` in `layoutBoard`, with its Performance & Risk Budget block, in `lib/diagram/board.js`
- [X] T005 [US1] Update the "decides svg: dotted, routed by column" test in `test/diagram.test.js` to the repeat ids (FR-013)
- [X] T006 [US1] Remove the back loop and the bump counter from `boardEdge` and `renderBoard` in `lib/diagram/svg.js`, keeping `edgePath` for `renderGraph` (FR-008)

## Phase 4: User Story 2 - A repeat is the same element (P1)

- [X] T007 [US2] Tests in `test/diagram.test.js`: the `↻` mark, `data-id`, `data-of`, `data-kind`, `data-label`, no `data-lines`, no DOM `id` with links on, the original's link wrapper, and the legend entry only when a repeat exists (FR-004)
- [X] T008 [US2] Add `repeatMark`, `data-of`, links through `repeatOf` and the legend entry in `lib/diagram/svg.js`
- [X] T009 [US2] Tests in `test/diagram.test.js` (the `node:vm` playground harness lives there): pointing at a repeat lights every copy and the readout says "(repeat)" with the union of "Fed by" and "Read by"; selecting a repeat selects the original's id; a repeat's `aria-label` starts with "repeat of"; issue badges paint on copies (FR-009; badges on copies have no test, because the harness has no `getBBox`)
- [X] T010 [US2] Group copies by `data-of` in `traceBoard`, and paint badges on copies in `paintBadges`, in `site/playground.js`

## Phase 5: User Story 3 - Counts, outputs and checks stay the same (P2)

- [X] T011 [US3] Tests: `<desc>` counts unchanged for every example; Mermaid and DOT unchanged for every example under `core` and `workshop` against main's `boardToGraph` output shape; `@link(to="eventmodel", node="rep:0:view:TierLimit")` is an unknown node, in `test/diagram.test.js` and `test/links.test.js` (FR-005, FR-006, FR-007)
- [X] T012 [US3] Counts skip repeats in `renderBoard`; `boardToGraph` maps repeats back; `entryOf` filters `rep:` ids, in `lib/diagram/svg.js`, `lib/diagram/board.js` and `lib/diagram/links.js`

## Phase 6: Polish

- [X] T013 Docs (the `docs-steward` refresh is skipped by owner decision, tracked as #97): One rule and board bullets in `docs/ARCHITECTURE.md`, a sentence in `EVENTLINE-AXI.md` "Order on the board", and the `placeReads`, `boardEdge` and board header comments (FR-010)
- [X] T014 Regenerate goldens with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js` and check that only `example-rate-limiter.json` and `forms.json` change (FR-012)
- [X] T015 Run `node scripts/build-site.js`, `npm test`, and `node scripts/bench.js` after (FR-014, FR-015)
- [X] T016 Render the rate-limiter board and a probe with a dashed repeat to PNG and check the mark and the command outline by eye
