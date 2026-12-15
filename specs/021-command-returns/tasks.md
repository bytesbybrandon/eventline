# Tasks: Declare what a command returns to its caller

**Input**: `specs/021-command-returns/`
**Tests**: in the new `test/command-returns.test.js`, plus `test/rules.test.js`, `test/api.test.js`, `test/cli-commands.test.js`, `test/docs-examples.test.js` and the unchanged guarantee goldens of `test/guarantee.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` before changes, and keep the bench table for the PR

## Phase 2: Foundational

- [X] T002 Tests: a model with no `@returns` parses to the same JSON as before (no `returns` key on commands); a parenthesized annotation value has a non-enumerable `raw` that `JSON.stringify` and `Object.keys` do not show, in `test/command-returns.test.js`
- [X] T003 Keep the raw text of each `@name(...)` as a non-enumerable `raw` in `parseAnnotations` in `lib/parser.js`, and update its budget block if it has one

## Phase 3: User Story 1 - Parse the response (P1)

- [X] T004 [US1] Tests: the dating model gives `returns: [{ shape: 'Match', fields: ['swiperId', 'targetId'], event: 'pair-matched' }, { event: 'swiped-right' }]` with no `returns` in `annotations`; `parse -f json` carries it; `@returns` on a read model stays in its annotations, in `test/command-returns.test.js`
- [X] T005 [US1] Tests: parse errors on the command's line for bare `@returns`, `@returns()`, `@returns(a | )`, `@returns(a, b)`, `@returns(k=v)`, `@returns("a-b")`, `@returns(M { a })`, `@returns(M {} from e)`, `@returns(M { a: x } from e)`, `@returns(M { a, a } from e)`, `@returns(a b)`, and two `@returns`, in `test/command-returns.test.js`
- [X] T006 [US1] Add `returnsFrom` to `lib/parser.js`, called from `parseCommand` after `conflictFrom`, and update the budget block

## Phase 4: User Story 2 - What each outcome returns (P1)

- [X] T007 [US2] Tests: `responseOf` gives `Match` with the branch's own `pair-matched` emission on the match branch, `swiped-right` on the default branch, `{ reject: 'DAILY_LIMIT' }` on the refusing branch, `null` for `@returns(pair-matched)` on the default branch, the `always` emission when only `always` records the event, and the first own emission when a branch records the event twice; `require('../lib')` exports `responseOf`, in `test/command-returns.test.js` and `test/api.test.js` if it lists exports
- [X] T008 [US2] Add `Model.responseOf(cmd, branch)` and `Model.returnsText(cmd)` to `lib/model.js`; export `responseOf` from `lib/index.js`

## Phase 5: User Story 3 - Findings (P1)

- [X] T009 [US3] Tests: one `unknown-return` for an unrecorded event, naming it and the recorded events; one for a shape whose event is unrecorded and no `unsourced-return-field` for it; none for an `always`-only event with a non-refusing branch; one per alternative when every branch refuses, even with `always`; per line for a command written twice; one `unsourced-return-field` naming field, shape, event and the lacking branch's guard when one of two branches lacks it; declaration fields used for a recording with no field list; the dating model gives only the accepted `guard-outside-append`, in `test/command-returns.test.js`
- [X] T010 [US3] Add `returnIssues(model)` to `lib/rules/core.js`, appended after `appendIssues` in `check`, and update the budget blocks
- [X] T011 [US3] Add `unknown-return` (references) and `unsourced-return-field` (fields) with title, reason, fix and bad and good examples to `lib/rules/catalogue.js`; run `node scripts/build-rules-doc.js`

## Phase 6: User Story 4 - Board and listings (P2)

- [X] T012 [US4] Tests: the dating board's swipe notes end with `returns Match | swiped-right` after the append note; a long response is clipped to 40 characters after `returns `; two lines of one command keep their own notes with repeats dropped; a model with no `@returns` draws the same board, in `test/command-returns.test.js`
- [X] T013 [US4] In `lib/diagram/board.js`: `commandGroups` keeps per-line `returnsNotes`; `commandNotes` appends them; update the budget blocks
- [X] T014 [US4] Tests: `triggers` and `commands` add a last `returns` column in TOON, text and JSON when some command has `@returns`, blank for read model rows and commands without one; no column otherwise, in `test/command-returns.test.js`
- [X] T015 [US4] Add the conditional `returns` column to `lib/commands/triggers.js` and `lib/commands/commands.js`

## Phase 7: User Story 5 - Docs (P3)

- [X] T016 [US5] `docs/LANGUAGE.md`: a "Responses" part after Append conditions with the dating example as an `eventline` block, `@returns` in the Normative Extension Grammar, a line in Notes and annotations
- [X] T017 [US5] `docs/GLOSSARY.md` "Response" entry; `docs/EVENT-MODELING.md` one line; `EVENTLINE-AXI.md` the `returns` column
- [X] T018 [US5] Tests: the Responses section names `@returns`, `|`, `from`, `unknown-return` and `unsourced-return-field`, and each FR-011 file holds its item, in `test/command-returns.test.js`

## Phase 8: Polish

- [X] T019 Check every guarantee golden is unchanged
- [X] T020 Run `node scripts/build-site.js`, `npm test` and `node scripts/bench.js` after, and keep both tables for the PR
- [X] T021 Walk through `quickstart.md`
- [X] T022 Tests: the playground highlighter colors `@returns` as an annotation (FR-012), in `test/command-returns.test.js`
- [X] T023 Write the PR body with the release note, including the FR-015 note that `@returns` on a command was an ignored free annotation and may now produce a parse error or a finding, and both bench tables

## Dependencies

T003 before T006; T006 before T007 to T018; T008 before T010, T013 and T015; docs after the behavior they describe.
