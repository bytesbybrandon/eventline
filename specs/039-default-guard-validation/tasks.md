# Tasks: Report duplicate defaults, non-final defaults, empty guards and repeated guards

**Input**: `specs/039-default-guard-validation/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 to SC-005; new ones go in `test/rules.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` on the branch base, and record the gzip bytes of `site/eventline.js` (baseline in `specs/039-default-guard-validation/plan.md`)

## Phase 2: Foundational

- [X] T002 Add `branchOrderIssues(cmd, id)` with the outcome text helper (research R2, R5), called from `branchIssues`, reporting nothing yet, with a doc comment and budget block, in `lib/rules/core.js`

## Phase 3: User Story 1 - Be told when a command has two defaults (P1)

- [X] T003 [US1] Tests: two and three defaults in one block give `duplicate-default` on each default after the first with the FR-007a message (default 2, default 3, branch position, outcome); two blocks of one command that each end in a default give none, in `test/rules.test.js`
- [X] T004 [US1] Implement `duplicate-default` in `branchOrderIssues` in `lib/rules/core.js`

## Phase 4: User Story 2 - Be told when a default is not the last branch (P1)

- [X] T005 [US2] Tests: a guarded branch and a refusing branch after the default get `default-not-last`; `--[always]-->` after the default gives none; the issue model gives exactly one `duplicate-default` and one `default-not-last`; `default, --[]-->` and `small, default, small` give only `default-not-last` on the last branch, in `test/rules.test.js`
- [X] T006 [US2] Implement `default-not-last` in `branchOrderIssues` in `lib/rules/core.js`

## Phase 5: User Story 3 - Be told when a guard is empty (P1)

- [X] T007 [US3] Tests: `--[]-->`, `--[ ]-->`, `-[]->` and `--[ /* x */ ]-->` give `empty-guard` at the branch; `--[]-->` alone also gives `missing-default`; `policy P = x-done { id } --[]--> w -> two(id)` gives `policy-guard` and none of the four, in `test/rules.test.js`
- [X] T008 [US3] Implement `empty-guard` in `branchOrderIssues` in `lib/rules/core.js`

## Phase 6: User Story 4 - Be told when the same guard is written twice (P2)

- [X] T009 [US4] Tests: `small, small, default` gives one `duplicate-guard` at branch 2 naming branch 1, whatever the branches record; `x > 1` and `x>1` give none; a repeat across two blocks gives none, in `test/rules.test.js`
- [X] T010 [US4] Implement `duplicate-guard` in `branchOrderIssues` in `lib/rules/core.js`

## Phase 7: Polish

- [X] T011 Add the four catalogue entries after `default-rejects` with the FR-007 text and examples in `lib/rules/catalogue.js`; test that each bad example gives only its own rule among the four, in `test/rules.test.js`
- [X] T012 Add the branch order sentences next to "Explicit Fallback" in `docs/LANGUAGE.md`
- [X] T013 Run `node scripts/build-rules-doc.js` to regenerate `docs/RULES.md` and `node scripts/build-site.js` to rebuild `site/eventline.js`
- [X] T014 Run `npm test`, the quickstart, `node scripts/bench.js`, and measure the gzip bytes of `site/eventline.js`; confirm no golden, example or diagram changed
- [ ] T015 Open the PR against main with "Closes #65", both bench tables, the bundle bytes and the release note, and watch CI

## Dependencies

- T002 before every implementation task; each story's tests before its implementation.
- T011 after T010; T013 after T011 and T012; T014 and T015 last.

## Data model citations

- Rule ids, severity, profile, category and line: FR-001 to FR-004, FR-007 in `spec.md`; implemented by T004, T006, T008, T010, T011.
- Messages: FR-007a; tested by T003, T005, T007, T009.
- One finding per branch: FR-000; tested by T005.
