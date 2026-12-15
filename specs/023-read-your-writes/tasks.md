# Tasks: Describe read-your-own-writes with positions

**Input**: `specs/023-read-your-writes/`
**Tests**: in the new `test/read-your-writes.test.js`, plus `test/rules.test.js`, `test/cli-commands.test.js`, `test/command-returns.test.js`, `test/docs-examples.test.js` and the unchanged guarantee goldens of `test/guarantee.test.js`.

## Phase 1: Setup

- [ ] T001 Run `npm test` and `node scripts/bench.js` before changes, and keep the bench table for the PR

## Phase 2: Foundational

- [ ] T002 Tests: `Model.recordedEvents` gives non-refusing branches' events plus `always` events only when some branch does not refuse; `Model.returnsPosition` is false without `@position`, false when every branch refuses, true otherwise, in `test/read-your-writes.test.js`
- [ ] T003 Add `Model.recordedEvents(cmd)` and `Model.returnsPosition(cmd)` to `lib/model.js`; change `unknownReturns` in `lib/rules/core.js` to read `Model.recordedEvents`; update budget blocks

## Phase 3: User Story 1 - Parse `@position` (P1)

- [ ] T004 [US1] Tests: the dating model gives `position: true` with no `position` in `annotations`; `parse -f json` carries it; a command without it has no `position` key; `@position` without `@returns` parses; `@position` on a read model stays in its annotations; parse errors on the command's line for `@position()`, `@position(x)` and two `@position`, in `test/read-your-writes.test.js`
- [ ] T005 [US1] Add `positionFrom` to `lib/parser.js`, called from `parseCommand` after `returnsFrom`, and update the budget block

## Phase 4: User Story 2 - Parse `@awaits` (P1)

- [ ] T006 [US2] Tests: `@awaits(swipeRight)` and `@awaits(swipeRight, likeProfile)` give `awaits` in written order with no `awaits` in `annotations`; `parse -f json` carries `views[].awaits`; no `awaits` key without it; `@awaits` on a command stays in its annotations; parse errors on the read model's line for bare `@awaits`, `@awaits()`, `@awaits(a, )`, `@awaits("a")`, `@awaits(k=v)`, `@awaits(a b)`, `@awaits(a, a)` and two `@awaits`, in `test/read-your-writes.test.js`
- [ ] T007 [US2] Add `awaitsFrom` to `lib/parser.js`, called from `parseView`, and update the budget blocks

## Phase 5: `responseOf` and the rules (P1)

- [ ] T008 [US3] Tests: `responseOf` with `@position` gives `{ alternative, emission, position: true }` on the match branch, `{ position: true }` for a recording branch with no alternative, `null` for `--[x]--> []` with no `always`, `{ reject }` on a refusal; answers without `@position` are unchanged, in `test/read-your-writes.test.js`
- [ ] T009 [US3] Extend `Model.responseOf` in `lib/model.js` and update its budget block
- [ ] T010 [US3] Tests: one `unknown-await` on the read model's line for an unknown name, for a command without `@position`, and for a `@position` command whose every branch refuses; one `unrelated-await` naming the command, the read model and its source events; none of `unrelated-await` when `unknown-await` fires; names cover every line and actor; the dating model gives only the accepted `guard-outside-append`, in `test/read-your-writes.test.js`
- [ ] T011 [US3] Add `awaitIssues(model)` to `lib/rules/core.js`, appended after `returnIssues` in `check`, and update the budget blocks
- [ ] T012 [US3] Add `unknown-await` and `unrelated-await` (references) with title, reason, fix and bad and good examples to `lib/rules/catalogue.js`; run `node scripts/build-rules-doc.js`

## Phase 6: User Story 4 - Board and listings (P2)

- [ ] T013 [US4] Tests: `Model.responseText` for both, alternatives only, position only and neither; the board notes `returns Match | swiped-right + position`, `returns position`, a long response clipped before ` + position`, `awaits swipeRight` as the read model's last note, and a `@position` command whose every branch refuses still noted; a model with neither draws the same board, in `test/read-your-writes.test.js`
- [ ] T014 [US4] Add `Model.responseText` and `Model.showsReturns` to `lib/model.js`; in `lib/diagram/board.js` build the `returns` note through `responseText` in `commandGroups` and add the `awaits` note last in `viewNotes`; update the budget blocks
- [ ] T015 [US4] Tests: `commands` and `triggers` show `returns` with the position in TOON, text and JSON, including for `@position` alone; `triggers` adds a last `awaits` column only when some read model has `@awaits`, blank on other rows; no new column otherwise, in `test/read-your-writes.test.js`
- [ ] T016 [US4] Split `rows()` in `lib/commands/triggers.js` into `cells`, `commandRows`, `viewRows` and `rows`, add exported `columns(model)` read by `rows()` and `run()`; `lib/commands/commands.js` reads `Model.showsReturns` and `Model.responseText`; update the budget blocks with measured complexity

## Phase 7: User Story 5 - Docs (P2)

- [ ] T017 [US5] `docs/LANGUAGE.md`: a "Read your own writes" part after Responses with the dating example as an `eventline` block and how `@strong`, inline read models and position waits relate; `@position` and `@awaits` in the Normative Extension Grammar; a line in Notes and annotations
- [ ] T018 [US5] `docs/GLOSSARY.md` "Position" entry and `@strong` sentence in Freshness Policy; `docs/EVENT-MODELING.md` one line; `EVENTLINE-AXI.md` the `awaits` column and the position in `returns`
- [ ] T019 [US5] Tests: the Read your own writes section names `@position`, `@awaits`, `@strong`, `unknown-await` and `unrelated-await`, and each FR-011 file holds its item, in `test/read-your-writes.test.js`

## Phase 8: Polish

- [ ] T020 Tests: the playground highlighter colors `@position` and `@awaits` as annotations (FR-012), in `test/read-your-writes.test.js`
- [ ] T021 Check every guarantee golden is unchanged
- [ ] T022 Run `node scripts/build-site.js`, `npm test` and `node scripts/bench.js` after, and keep both tables and the bundle size for the PR
- [ ] T023 Walk through `quickstart.md`
- [ ] T024 Write the PR body with the release note, including the FR-015 note, both bench tables, the `triggers` complexity after the split, and the bundle size

## Dependencies

T003 before T009 and T011; T005 and T007 before T008 to T019; T009 before T011; T014 before T016; docs after the behavior they describe.
