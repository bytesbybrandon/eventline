# Tasks: Strip code comments from the built browser bundle

**Input**: `specs/019-bundle-trim/`
**Tests**: in `test/strip-comments.test.js` (new) and `test/site.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` before changes, and keep the bench table

## Phase 2: Foundational

- [X] T002 Tests: one test per FR-006 edge case with exact expected output, and unterminated input and `\0` input throwing, in `test/strip-comments.test.js`
- [X] T003 Implement `stripComments(source)` per FR-001, FR-001b, FR-002 and FR-002b, split into helpers under P2 limits, with a budget block, in `scripts/strip-comments.js`

## Phase 3: User Story 1 - The browser bundle is back under budget (P1)

- [X] T004 [US1] Tests: replace "ordinary comments stay" with comment-text-absent and literal-present checks, the FR-002a line oracle over every bundled module, all four examples through the bundle, the build banner as the first line (FR-005), and the 60,000-byte gzip budget, in `test/site.test.js`
- [X] T005 [US1] Require `stripComments` and remove `PERF_BLOCK` in `scripts/build-site.js`, then run `node scripts/build-site.js`

## Phase 4: User Story 2 - Contributors keep their comments (P1)

- [X] T006 [US2] Confirm `git diff --stat main -- lib/` is empty

## Phase 5: Polish

- [X] T007 Record the new size, the enforcing test and the all-comments sentence in `PERFORMANCE-STANDARDS.md`
- [X] T008 Run `node scripts/measure.js scripts` for the new functions' CC, `node scripts/bench.js` after, `npm test`, and the quickstart including the playground and the app in a browser; write the PR body per FR-010

## Dependencies

- T002 before T003; T003 before T004 and T005; T004 before T005; polish last.

Totals: 8 tasks; US1 2, US2 1, setup, foundational and polish 5.
