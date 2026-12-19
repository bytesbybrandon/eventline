# Tasks: always works like finally

**Input**: `specs/052-always-finally/`
**Tests**: in `products/eventline/test/always.test.js`, `test/open-catalogue.test.js` and `test/read-your-writes.test.js`; paths below are under `products/eventline/`.

## Phase 1: Setup

- [X] T001 Run `npm test` from the root, measure the bundle and run `node scripts/bench.js` on main before changes

## Phase 2: Foundational

- [X] T002 Add `alwaysRuns(cmd)`, use it in `Model.recordedEvents`, and add `Model.noMatchResponse(cmd)` in `lib/model.js`

## Phase 3: User Story 1 - A guarded branch plus always needs no default (P1)

- [X] T003 [US1] Tests: the refund model gets no `missing-default`; plus `-[default]-> []` gets neither finding; without `always` `missing-default` fires as today; update line 67, in `test/always.test.js`
- [X] T004 [US1] Skip `missing-default` for a block with an `always` edge in `branchIssues`, `lib/rules/core.js`

## Phase 4: User Story 2 - A branch that repeats an always event is flagged (P1)

- [X] T005 [US2] Tests: plus `-[default]-> [refund-requested { ... }]` gets one `always-repeated` naming the event and `default` on the branch's line; a guarded branch is named by its guard; a branch listing the event twice gets one finding; no `always` means no finding; update line 58, in `test/always.test.js`
- [X] T006 [US2] Report `always-repeated` in `branchIssues`, `lib/rules/core.js`, and add its catalogue entry after `missing-default` in `lib/rules/catalogue.js`

## Phase 5: User Story 3 - Everything that reads what a command records agrees (P2)

- [X] T007 [US3] Tests: refuse plus `always` with no default gets no `no-events`, no `missing-default` and no `unknown-return` for `@returns` of the `always` event; all outcomes refusing keeps `no-events` with "every outcome refuses" (line 65); `-[x]-> []` plus `always` gets no `no-events`; `@position` on refuse plus `always` returns a position; no-match `unsourced-return-field` worded "the always edge records" and deduplicated behind a branch finding; the clash error names the `always` edge's line (SC-004), in `test/always.test.js`; `/can record nothing/` at `test/read-your-writes.test.js` line 111
- [X] T008 [US3] `no-events` from `Model.recordedEvents` with the new message, `unsourced-return-field` checks `Model.noMatchResponse` after the branch loop, and the reworded `unknown-return` and `unknown-await` messages, in `lib/rules/core.js`
- [X] T009 [US3] `eventLine` reads `always` edges in `lib/parser.js`

## Phase 6: Polish

- [X] T010 Reword the `why` text of `missing-default`, `no-events`, `unknown-return` and `unknown-await` in `lib/rules/catalogue.js`, extend the exceptions in `test/open-catalogue.test.js` (compare all but `why` and `fix`; assert `always-repeated` on its own), and run `node scripts/build-rules-doc.js`
- [X] T011 Update `docs/LANGUAGE.md`: Explicit Fallback, the Always section, the `@returns` bullets and line 235, the `@position` bullet and line 274, and name `always-repeated`
- [X] T012 Refresh the P0 budget headers of `branchIssues`, `unsourcedReturns` and `Model.recordedEvents`
- [X] T013 Run `node scripts/build-site.js`, `npm test` with goldens unchanged, measure the bundle, run the bench alternating with main, and run the quickstart

## Dependencies

- T002 before T008; tests before their implementation; T006 before T010; polish last.

Totals: 13 tasks; US1 2, US2 2, US3 3, setup, foundational and polish 6.
