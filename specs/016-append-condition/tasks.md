# Tasks: State a command's append condition and what happens on a conflict

**Input**: `specs/016-append-condition/`
**Tests**: in the new `test/append-condition.test.js`, plus `test/diagram.test.js` (`decideLabel`), `test/rules.test.js`, `test/playground.test.js` and the guarantee goldens of `test/guarantee.test.js`, the ones holding a reworded boundary message regenerated on purpose.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` before changes, and keep the bench table for the PR

## Phase 2: Foundational

- [X] T002 Tests: a model with no `@append` or `@conflict` parses to the same JSON as before (no `append` or `conflict` key), in `test/append-condition.test.js`
- [X] T003 Tests: `Model.boundaryEvents` maps each boundary to the events its commands record; `Model.appendCoverage` returns `null` with no `@append`, covers by `#tag`, alias, event and boundary in that order, and lists `unknown` and `shared` names, in `test/append-condition.test.js`
- [X] T004 Add `Model.boundaryEvents(model)` and `Model.appendCoverage(cmd, boundaryEvents)` to `lib/model.js`

## Phase 3: User Stories 1 and 2 - Parse the condition and the conflict handling (P1)

- [X] T005 [US1] [US2] Tests: the dating model gives `append: ['#pair']` and `conflict: { action: 'retry', limit: 3 }` with neither in `annotations`; `@conflict(fail)` gives `{ action: 'fail' }`; `parse -f json` carries both, in `test/append-condition.test.js`
- [X] T006 [US1] [US2] Tests: parse errors on the command's line for bare `@append`, `@append()`, `@append(x=1)`, `@append(a b)`, bare `@conflict`, `@conflict(retry)`, `@conflict(retry=0)`, `@conflict(retry=1.5)`, `@conflict(fail, retry=3)`, `@conflict(later)`, `@conflict(wait=1)`, and each annotation written twice, in `test/append-condition.test.js`
- [X] T007 [US1] [US2] Add `appendFrom` and `conflictFrom` to `lib/parser.js`, called from `parseCommand`, and update the budget block

## Phase 4: User Story 3 - Scope and the default condition (P1)

- [X] T008 [US3] Tests: a command with a written `@append` and no boundary or tag query gets no `command-boundary`; a model with no boundary where a command writes `@append` gets no `boundaries`; reworded messages; a command with `in Name(key)` only, both, or tag queries only and no `@append` gets no `guard-outside-append` for a guard naming any fact, in `test/append-condition.test.js`
- [X] T009 [US3] Add `statesScope(cmd)`; use it in `placementIssues` and `modelIssues`; reword both messages to "a boundary, a tag query or an append condition", in `lib/rules/core.js`
- [X] T010 [US3] Reword the title, reason and fix of `command-boundary` and `boundaries` in `lib/rules/catalogue.js`

## Phase 5: User Stories 1 and 4 - Append findings (P1)

- [X] T011 [US1] [US4] Tests: `unknown-append-item` once for a reads-nothing command with `@append(x)` and `@conflict(fail)`; once for `@conflict` alone on a plain-fact command; once per unknown name and per shared alias; none for `@append(Account)` on an `in Account(id)` command reading an `Account` event, in `test/append-condition.test.js`
- [X] T012 [US4] Tests: the dating model without `@accept` gives one `guard-outside-append` naming `count(today) >= 100` and `today`; with `@accept` it is accepted; a guard naming an event read inside and outside is reported once; `default` and `always` are skipped, in `test/append-condition.test.js`
- [X] T013 [US1] [US4] Add `appendIssues(model)` to `lib/rules/core.js`, appended after `tagQueryIssues` in `check`, and update the `check` budget block
- [X] T014 [US1] [US4] Add `unknown-append-item` and `guard-outside-append` with title, reason, fix and bad and good examples to `lib/rules/catalogue.js`; run `node scripts/build-rules-doc.js`

## Phase 6: User Story 5 - Board (P2)

- [X] T015 [US5] Tests: `decideLabel(f, true)` ends with `not in append`, and `decideLabel(f)` is unchanged, in `test/diagram.test.js`
- [X] T016 [US5] Tests: the dating board's swipe notes end with `append #pair; retry 3` and the decides-from label is `*, #pair, as pairSwipes; *, #swiper, window 1d, as today, not in append`; `@conflict(fail)` alone gives `fail`; a left-out fact with no box gives `(not in append)` in the checks note; two lines of one command keep their own conditions and notes; Mermaid and DOT carry `not in append`; a model with no annotation draws the same board, in `test/append-condition.test.js`
- [X] T017 [US5] In `lib/diagram/board.js`: `commandGroups` keeps per-line `outside` facts and `appendNotes`; `decideLabel(f, outside)`; `checkLabel` marks left-out facts; `commandNotes` appends the notes; update the budget blocks

## Phase 7: User Story 6 - Docs (P3)

- [X] T018 [US6] `docs/LANGUAGE.md`: an "Append conditions" part after Tag queries, the Boundaries sentence, both annotations in the Normative Extension Grammar, a line in Notes and annotations
- [X] T019 [US6] `docs/GLOSSARY.md` "Append condition" entry and links; `docs/EVENT-MODELING.md` DCB paragraph and table row

## Phase 8: Polish

- [X] T020 Regenerate on purpose the guarantee goldens that hold a reworded boundary message, and check every other golden is unchanged
- [X] T021 Run `node scripts/build-site.js`, `npm test` and `node scripts/bench.js` after, and keep both tables for the PR
- [X] T022 Tests: the dating model still gets the `optional-on` suggestion with tags kept when a fact is made plain, and the #84 tag query rules still fire, with `@append` present (FR-008); the playground colors `@append` and `@conflict` as annotations (FR-012), in `test/append-condition.test.js`
- [X] T023 Walk through `quickstart.md`

## Dependencies

T004 before T007, T013 and T017; T007 before T008 to T017; docs after the behavior they describe.
