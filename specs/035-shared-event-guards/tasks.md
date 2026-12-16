# Tasks: Show every route that records a shared event

**Input**: `specs/035-shared-event-guards/`
**Tests**: in `test/board-crossings.test.js` (FR-013) and the goldens in `test/guarantee.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` before changes (bench before is in `plan.md`)

## Phase 2: Foundational

- [X] T002 Tests for the route text helper: `always` alone, blank for default only, today's single-guard text, joined guards with `default` last, the 60 and 48 caps with ` · …` (`data-model.md` Event box condition, Arrow label), clipped-equal guards both shown (`data-model.md` Route set.guards), in `test/board-crossings.test.js`
- [X] T003 Add `routeText` and the route set gathering per command box (`data-model.md` Route set.guards, Route set.default, Route set.always) in `lib/diagram/board.js`, exporting `routeText` for the tests

## Phase 3: User Story 1 - Every route of one command (P1)

- [X] T004 [US1] Tests: the issue model reads `if small · large · default` with one tree line in board, Mermaid, DOT and SVG; same-name blocks; `user -> choose` and `admin -> choose` sharing one box; `always` plus a guard reads `always`, in `test/board-crossings.test.js`
- [X] T005 [US1] Take the event box condition from the owning box's route set in `hangBranch` in `lib/diagram/board.js`, with its budget block updated

## Phase 4: User Story 2 - Routes from another command (P2)

- [X] T006 [US2] Tests: the two-command model has one arrow from `override` labelled `urgent · later · default` and the box reads only the owning box's routes, in board, Mermaid, DOT and SVG, in `test/board-crossings.test.js`
- [X] T007 [US2] Take the arrow label from the box's route set in `hangBranch` in `lib/diagram/board.js` (`data-model.md` Arrow label)

## Phase 5: Polish

- [X] T008 Regenerate on purpose `test/fixtures/guarantee/example-swipe-right.json` and `test/fixtures/guarantee/example-swipe-right-pair-stream.json` with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and confirm no other golden changes
- [X] T009 Add "Several routes to one event" under Primitive 1: Commands in `docs/LANGUAGE.md`
- [X] T010 Confirm byte-identical output for every other example, guarantee model and docs code block against base 09a5957 (FR-005, SC-004)
- [X] T011 Run `node scripts/build-site.js`, `npm test`, `node scripts/bench.js` and the quickstart; record the bench after table and the gzip bundle bytes

## Dependencies

- T002 before T003; T003 before T005 and T007; tests before their implementation; polish last.
- US1 and US2 both edit `hangBranch`, so they run in order, not in parallel.

## Parallel examples

- T002, T004 and T006 are all in one test file, so none is marked `[P]`; T009 can run beside T008.

## Strategy

MVP is User Story 1 (T001 to T005), which fixes the issue's model and the shipped swipe-right example.

Totals: 11 tasks; US1 2, US2 2, setup, foundational and polish 7.
