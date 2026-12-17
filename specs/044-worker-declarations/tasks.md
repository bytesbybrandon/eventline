# Tasks: Worker declarations

**Input**: `specs/044-worker-declarations/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 to SC-004; new ones go in `products/eventline/test/workers.test.js`. Paths below are under `products/eventline/`.

## Phase 1: Setup

- [X] T001 Run `node scripts/bench.js` three times on origin/main in the quiet slot the team lead gives, and record the medians and the gzip bytes of `site/eventline.js` in plan.md "Baseline (before)"

## Phase 2: Foundational

- [X] T002 Add `this.workers = []` and the conditional `workers` key in `toJSON` (data-model.md) in `lib/model.js`; add `workers` to `parseStatement`'s `before` counts in `lib/parser.js`

## Phase 3: User Story 1 - Declare a worker and say things about it (P1)

- [X] T003 [US1] Tests: the four forms, `context`, JSON present only when declared, the duplicate parse error, one test per keyword-table policy row and `worker` followed by a line break (regression, pass on main), in `test/workers.test.js`
- [X] T004 [US1] Implement `parseWorker`, the `FORMS` entry, `sc.workers` and the "Unexpected" message (research R1 to R3) in `lib/parser.js`
- [X] T005 [US1] Add the `worker` entry to `KEYWORDS` in `lib/keywords.js`; run `test/keywords.test.js`
- [X] T006 [US1] Regenerate only the two "Unexpected" goldens with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js` and confirm with `git diff` that nothing else changed in `test/fixtures/guarantee/`

## Phase 4: User Story 2 - Be told when a worker declaration is wrong or unused (P1)

- [X] T007 [US2] Tests: `worker-kind-conflict` with a service and with an actor, `worker-unused` and its `@accept`, `accept-invalid` on a worker, `worker-undeclared` under eventmodeling only and only with a declared worker, a declared service counting as declared, a named-policy-only worker not unused, the finding subject, in `test/workers.test.js`
- [X] T008 [US2] Implement `workerIssues` in `lib/rules/core.js` (research R4)
- [X] T009 [US2] Implement `workerUndeclared` in `eventmodelingIssues` and workers in `acceptIssues` in `lib/rules/profile.js` (research R4, R5)
- [X] T010 [US2] Add workers to `statements()` and the marks in `accepted()` in `lib/rules/index.js` (research R5)
- [X] T011 [US2] Add the three catalogue entries with bad and good examples (FR-010) in `lib/rules/catalogue.js`; test that each bad example gives its rule and each good one does not, in `test/workers.test.js`

## Phase 5: User Story 3 - See declared workers in the actors listing and on the board (P2)

- [X] T012 [US3] Tests: the `workers` table in TOON and text, `{actors, workers}` under `-f json`, unchanged output with no worker; the three board cases, the unused box's sub-label, tooltip notes, ranges and column, hidden with `showUnused: false`; an `@link` to an unused declared worker resolves, in `test/workers.test.js`
- [X] T013 [US3] Implement the workers table in `lib/commands/actors.js` (research R6)
- [X] T014 [US3] Implement `placeUnusedWorkers` and `unusedIds` in `lib/diagram/board.js` (research R7)

## Phase 6: User Story 4 - Read when to write a worker and when a worker service (P2)

- [X] T015 [US4] Document the statement, grammar, keyword table, model fields, effects, "Notes and annotations" and "Accepting a finding" entries in `docs/LANGUAGE.md`; the worker-or-service guidance in `docs/ACTORS.md` "Services"; the actors output in `EVENTLINE-AXI.md`

## Phase 7: Polish

- [X] T016 Run `node scripts/build-rules-doc.js` to regenerate `docs/RULES.md` and `node scripts/build-site.js` to rebuild the site
- [X] T017 Run `npm test` from the repository root and the quickstart; confirm every example's `parse -f json`, findings and board match main
- [ ] T018 After #154 merges: rebase onto main, call `idFrom(annotations, line)` in `parseWorker`, add workers to #154's id element list (`worker <name>`, plural `workers`) with tests, rerun T016 and T017
- [ ] T019 Run `node scripts/bench.js` three times on the branch (after the baseline slot), and measure the gzip bytes of `site/eventline.js`
- [ ] T020 Open a draft PR against main with "Closes #155", both bench tables, the bundle bytes, the golden explanation and the release note; watch CI

## Dependencies

T001 needs the team lead's slot and blocks only T019. T002 blocks T004 and T008 to T014. Tests (T003, T007, T012) come before their implementation tasks. T018 waits for #154 to merge. T020 needs T016 to T019.
