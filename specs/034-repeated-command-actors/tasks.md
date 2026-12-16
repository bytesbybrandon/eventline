# Tasks: Keep every actor when command names repeat outside contexts

**Input**: `specs/034-repeated-command-actors/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 to SC-003 and FR-005; new ones go in `test/repeated-commands.test.js`.

## Phase 1: Setup

- [X] T001 Rebase onto `origin/fix/shared-event-guards-63`, run `npm test` and `node scripts/bench.js`, and record the gzip bytes of `site/eventline.js`

## Phase 2: User Story 1 - See every caller of a repeated command name on the board (P1)

- [X] T002 [US1] Tests: the reproduction model draws `actor:save` (alice), `actor:save@bob` and one `cmd:save` labelled `save(id)` in SVG, Mermaid and DOT, with both callers' source ranges and both events under `cmd:save`; `Alice` and `alice` are one caller; callers `a_b`, `a-b` and `a-b-2` after alice get `actor:save@a-b`, `actor:save@a-b-2` and `actor:save@a-b-2-2`; later callers stack in the command's column in source order; the box keeps the first declaration's slice type and the boundary of the first declaration that names one; `@planned` on either declaration marks the box planned; the slice lists every caller box, in `test/repeated-commands.test.js`
- [X] T003 [US1] Tests: each event's condition on the shared box includes every caller's route (#63's combined condition), none dropped, in `test/repeated-commands.test.js`
- [X] T004 [US1] Tests: every model in `examples/`, the docs `eventline` blocks and the guarantee goldens draw as before (the existing golden and diagram tests), and the `docs/ACTORS.md` model gains an `admin` box, in `test/repeated-commands.test.js`
- [X] T005 [US1] Implement callers in `commandGroups`, one actor box and arrow per caller in `placeCommands`, and every caller box in the slice members in `hangEvents`, in `lib/diagram/board.js`, with its own copy of the `slug` line from `lib/diagram/links.js`, with doc comments and budget blocks updated

## Phase 3: User Story 2 - Be told when a repeated name is a mistake (P1)

- [X] T006 [US2] Tests: different parameter lists (by name, order, type or `?`) give one `command-signature-mismatch` warning per differing declaration on its line naming the first declaration's line, under every rule set; equal lists give none; arrow labels follow FR-004 (`(other)`, `Admin · (other)`, `(id) | (other)`, clipped at 32), in `test/repeated-commands.test.js`
- [X] T007 [US2] Implement `signatureIssues` in `lib/rules/core.js`, called from `check`, with a budget block, and the FR-004 arrow label in `triggerArrow` in `lib/diagram/board.js`
- [X] T008 [US2] Add the `command-signature-mismatch` entry (core, warn, structure) with a bad and good example in `lib/rules/catalogue.js`; test that the good example has no finding under core and the bad one exactly this one

## Phase 4: User Story 3 - Name one command consistently across tools (P2)

- [X] T009 [US3] Tests: `deps save` reports one command recording both events; a policy issuing `save(id)` reaches `cmd:save`; the dataflow diagram has one `cmd:save` with both callers; links from the dataflow `cmd:save` reach the board's `cmd:save`; `missing-default` still flags bob's declaration with no default; a scenario under alice expecting an event only bob records still gets `scenario-then-mismatch`, in `test/repeated-commands.test.js`

## Phase 5: Polish

- [X] T010 Extend "Strings, comments and repeated blocks" in `docs/LANGUAGE.md`: repeated names across actors and parameter lists, how annotations combine, and that a second `@slice` does not move the box
- [X] T011 Run `node scripts/build-rules-doc.js` and `node scripts/build-site.js`, and confirm no golden, example or docs model block changed
- [X] T012 Run `npm test`, the quickstart, `node scripts/bench.js`, and measure the gzip bytes of `site/eventline.js`
- [ ] T013 After #63 merges, rebase onto main, rerun T012 with the bench before on that main, and open the PR

## Dependencies

- T002 to T004 before T005; T006 before T007; T008 after T007.
- T009 after T005 and T007.
- Polish runs last; T013 waits for #63 to merge.

## Parallel Examples

- T006 and T008 touch the rules while T005 touches the board, so they can be written side by side.

## Strategy

MVP is US1 plus US2, since the board fix and the warning together answer the issue; US3 is tests pinning behaviour that already holds.

Totals: 13 tasks; US1 4, US2 3, US3 1, setup and polish 5.

## Phase 6: Convergence

- [ ] T014 Once #63's combined condition is on this branch, make the shared-event route test in `test/repeated-commands.test.js` a plain test (drop its `todo`) and confirm it passes per Spec §FR-003, US1/AC1 (partial)
