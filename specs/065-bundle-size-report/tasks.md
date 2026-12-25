# Tasks: Bundle sizes reported by CI, with fixed limits

**Input**: `specs/065-bundle-size-report/`
**Tests**: in `products/eventline/test/bundle-sizes.test.js` (new) and `products/eventline/test/site.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` from the root before changes and record the counts

## Phase 2: Foundational

- [X] T002 Add `products/eventline/bundle-limits.json` with `site/eventline.js` 62500, `site/diagrams.js` 8000, `site/format.js` 4000 (FR-001, FR-002)
- [X] T003 Unit tests first in `products/eventline/test/bundle-sizes.test.js`: `table()` and `overLimit()` on made-up rows for a signed change, `new`, `n/a`, exactly at the limit, one byte over (FR-003 message) and a missing file
- [X] T004 Add `products/eventline/scripts/bundle-sizes.js` with `limits()`, `measure(base)`, `overLimit(rows)` and `table(rows)`, gzip at the default level, P2 budget blocks on the four exports, and no side effects on require (FR-003, FR-007)

## Phase 3: User Story 1 - A feature PR touches no size numbers (P1)

- [X] T005 [US1] In `products/eventline/test/site.test.js`, replace the three size assertions with one limits test over `measure()` and one test that the limits file's keys equal the files of `bundles()`; reword the diagrams and format test titles to drop numbers and keep their module assertions (FR-001a, FR-009a)
- [X] T006 [US1] Make `products/eventline/scripts/bench.js` print every bundle in the limits file through `measure()` (FR-007)

## Phase 4: User Story 2 - Reviewers see every size and its change (P1)

- [X] T007 [US2] CLI tests first in `products/eventline/test/bundle-sizes.test.js` with a temporary git repository and `GITHUB_STEP_SUMMARY` removed: `--base HEAD` (0), all zeros (n/a), an unknown sha (n/a), the first commit (`new`), `--out` relative to the working directory
- [X] T008 [US2] Add the CLI under `require.main === module`: `--base`, `--out`, stdout, `$GITHUB_STEP_SUMMARY`, the `<!-- bundle-sizes -->` marker (FR-004)
- [X] T009 [US2] In `.github/workflows/ci.yml`, add the build job's report step (`if: !cancelled()`, base fetch with a `::warning::` on failure) and the `bundle-sizes` artifact upload on pull requests (FR-004)
- [X] T010 [US2] Add the `bundle-sizes-comment` job: `needs: build`, pull requests not from forks, `continue-on-error`, only `pull-requests: write`, the marker lookup and edit or create with `gh api` (FR-006)

## Phase 5: User Story 3 - Crossing a limit stops the PR (P1)

- [X] T011 [US3] CLI test: a lowered limit exits 1 with the FR-003 message on stderr after the table on stdout (FR-005)
- [X] T012 [US3] Lower one limit locally, capture the failing `npm test` and report output, restore it (SC-003; not pushed)

## Phase 6: Polish

- [X] T013 Run docs-steward in maintain mode for `products/eventline/PERFORMANCE-STANDARDS.md` and `products/eventline/docs/ARCHITECTURE.md`; send the plan hash and exact edits to the team lead and wait for the owner's OK (FR-008, FR-009, FR-010)
- [X] T014 Apply the approved doc edits: Bundle budget section without numbers, line 35 reworded, three Bundle audit rows and red flag 4 gone with the flags renumbered, a Bundles row in the measurement table, the two ARCHITECTURE.md sentences; refresh `.documentation/project.json` with its root set back to `.`
- [X] T015 Run the SC-001 grep and read every hit
- [ ] T016 Run `npm test` from the root and the quickstart; open the PR and check the job summary table and the single comment across two pushes (SC-002, SC-004)

## Dependencies

- T002 before T004; tests before their implementation (T003 before T004, T007 and T011 before T008); T004 before T005, T006 and T008; T008 before T009; T009 before T010; T013 before T014; T016 last.

Totals: 16 tasks; US1 2, US2 4, US3 2, setup, foundational and polish 8.
