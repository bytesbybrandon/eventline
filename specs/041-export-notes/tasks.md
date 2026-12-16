# Tasks: Carry box notes into Mermaid and DOT, and escape Mermaid labels

**Input**: `specs/041-export-notes/`
**Tests**: in `test/export-notes.test.js` (FR-011), the flipped assertion in `test/append-condition.test.js:118`, and the unchanged goldens in `test/guarantee.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` three times before changes (bench before is in `plan.md`), and save every tracked model's SVG, Mermaid and DOT output at the merge base 910ae31 for comparison

## Phase 2: Foundational

- [X] T002 Tests for `noteOrder`: `translates from` and `checks` first, then refusals, then the other notes; empty for a box with neither; SVG `noteLines` output unchanged for every tracked model, in `test/export-notes.test.js`
- [X] T003 Add `noteOrder(n)` to `lib/diagram/board.js` and make `noteLines` in `lib/diagram/geometry.js` read from it (`research.md` R2), with budget blocks updated

## Phase 3: User Story 1 - Box notes in Mermaid and DOT (P1)

- [X] T004 [US1] Tests: `examples/swipe-right.dsl` command and read model nodes in Mermaid and DOT carry their notes after the refusal line; a read model with `from`, `read in` and `awaits`; a command with all five line kinds in FR-003 order; `checks` on one line; a box with no notes unchanged; no node or arrow added; `@note` text absent, in `test/export-notes.test.js`
- [X] T005 [US1] Set the graph node's `notes` from `noteOrder` in `boardToGraph` in `lib/diagram/board.js`, and write `n.notes` in `toMermaid` and `toDot` in `lib/diagram/export.js` (`research.md` R1), with budget blocks updated
- [X] T006 [US1] Flip `test/append-condition.test.js:118` to expect `retry 3` in Mermaid (`research.md` R6)

## Phase 4: User Story 2 - Escaping in Mermaid (P1)

- [X] T007 [US2] Tests: #146's model gives `n2["a-done<br/><i>if x #60; 3 #38; y</i>"]`; `<`, `>` and `&` escaped in a node label, sub-label, note or refusal line, arrow label and group label in the event model and in `containers`; `#` and `"` escaped once; `<br/>`, `<i>` and click hrefs untouched; DOT unchanged, in `test/export-notes.test.js`
- [X] T008 [US2] Extend `ql` in `lib/diagram/export.js` (`research.md` R3)

## Phase 5: Polish

- [X] T009 Add to `docs/LANGUAGE.md`, after the refusal sentence, that box notes travel to Mermaid and DOT and `@note` text does not
- [X] T010 Confirm against the merge base: SVG byte-identical for every tracked model, DOT identical for boxes with no notes, Mermaid differing only in escaping and note lines; goldens unchanged (FR-005, FR-009)
- [X] T011 Run `node scripts/build-site.js`, `npm test`, and the quickstart; record the gzip bundle bytes
- [X] T012 Run the bench after, three runs alternating with main, medians against main's medians; 5% bar at 10x and 50x
- [X] T013 Render a label with `<`, `>`, `&` and `#` in Mermaid 11 through Playwright on a scratch page and record the version and result for the PR (`research.md` R5)

## Dependencies

- T001 first; T002 before T003; T003 before T004 and T005; T004 before T005; T007 before T008; polish last.

## Parallel examples

- T006 and T009 touch different files and can run beside T007 and T008.
