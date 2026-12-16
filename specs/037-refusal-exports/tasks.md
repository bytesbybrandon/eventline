# Tasks: Show which guard produces each refusal in every board export

**Input**: `specs/037-refusal-exports/`
**Tests**: in `test/refusal-exports.test.js` (FR-013), updated `test/syntax.test.js` and `test/append-condition.test.js`, and the goldens in `test/guarantee.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` before changes (bench before is in `plan.md`), and save every model's board, SVG, Mermaid and DOT output at the merge base for comparison

## Phase 2: Foundational

- [X] T002 Tests for `routeText`: ` · …` appears only when a guard was dropped, one guard with a long prefix stays uncut past the cap, today's event texts unchanged (`research.md` R3), in `test/refusal-exports.test.js`
- [X] T003 Fix the cut mark in `routeText` in `lib/diagram/board.js`, with its budget block updated

## Phase 3: User Story 1 - Refusal guards on the board (P1)

- [X] T004 [US1] Tests: the issue model's `refusals` is `["rejects INVALID if bad", "rejects BLOCKED if worse"]` and `notes` has no `rejects` line; one code from two guards; a default-only code; a guard plus default; a box shared across actors; clipped-equal guards; the 60 target with ` · …`; `examples/username.dsl` reads `rejects TAKEN if count(username-claimed)…`; no `refusals` key on boxes without refusals or on repeat boxes; SVG text shows both lines under `choose(id)`, in `test/refusal-exports.test.js`
- [X] T005 [US1] Replace `rejectsOf` with `refusalsOf`, drop rejects from `commandNotes`, and set `refusals` on command boxes in `lib/diagram/board.js` (`data-model.md` Refusal set, `refusals`), with budget blocks updated
- [X] T006 [US1] Put `refusals` after the `translates from` and `checks` lines in `noteLines` in `lib/diagram/geometry.js` (`research.md` R5)
- [X] T007 [US1] Move the `rejects` assertions in `test/syntax.test.js` and `test/append-condition.test.js` to `refusals`

## Phase 4: User Story 2 - Refusals in Mermaid and DOT (P1)

- [X] T008 [US2] Tests: the exact Mermaid and DOT nodes for the issue model (spec US2 scenario 1); a guarded event branch keeps `if vip`; no node or arrow added; escaping of `"` and `#` in a guard, in `test/refusal-exports.test.js`
- [X] T009 [US2] Copy `refusals` in `boardToGraph` in `lib/diagram/board.js`, and append the lines in `toMermaid` and `toDot` in `lib/diagram/export.js` (`research.md` R6), with budget blocks updated

## Phase 5: Polish

- [X] T010 Regenerate on purpose `example-billing.json`, `example-swipe-right.json`, `example-username.json` and `forms.json` with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and confirm no other golden changes
- [X] T011 Add how a refusal and its guard are drawn to `docs/LANGUAGE.md` after "`reject CODE` refuses the command and records nothing"
- [X] T012 Confirm byte-identical output for every model without refusals against the merge base (FR-006, SC-003)
- [X] T013 Run `node scripts/build-site.js`, `npm test`, `node scripts/bench.js` and the quickstart; record the bench after table and the gzip bundle bytes

## Dependencies

- T001 first; T002 before T003; T004 before T005 to T007; T005 before T008 and T009; polish last.

## Parallel examples

- T006 and T007 touch different files and can run beside each other after T005; T011 can run beside T010.

## Strategy

MVP is User Story 1 (T001 to T007), which shows every refusal guard on the board and in SVG.

Totals: 13 tasks; US1 4, US2 2, setup, foundational and polish 7.
