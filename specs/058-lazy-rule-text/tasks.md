# Tasks: Strip rule explanations from the site bundle

**Input**: `specs/058-lazy-rule-text/`
**Tests**: in `products/eventline/test/site.test.js`; paths are under `products/eventline/` unless they start with `specs/` or `.documentation/`.

## Phase 1: Setup

- [X] T001 Run `npm test` from the root on the branch base and record `site/eventline.js` raw and gzip sizes and the `eventline-axi rules --format json` output

## Phase 2: User Story 1 - The landing page loads less (P1)

- [X] T002 [US1] Tests first in `test/site.test.js`: replace the `RULES` equality (line 50) with the comparison against `lib.RULES` minus `why`, `fix`, `example` and the no-stripped-key check; add the sampled-text test; widen the `check()` loop to all of `examples/` in `core`, `workshop`, `eventmodeling`, `slicerm`; add `lib/rules/catalogue.js` to the main bundle's externals in the module-list test; run and see them fail (FR-003, FR-006 to FR-008)
- [X] T003 [US1] `scripts/build-site.js`: `TEXT`, `browserCatalogue()`, the externals entry for the main bundle; run `node scripts/build-site.js` and `npm test` to green (FR-001, FR-002, FR-009)

## Phase 3: User Story 2 - Everything outside the page is unchanged (P1)

- [X] T004 [US2] Verify `git diff origin/main -- lib docs/RULES.md` is empty, `node scripts/build-rules-doc.js` leaves `docs/RULES.md` unchanged, and `eventline-axi rules --format json` equals T001's (FR-004, FR-005)

## Phase 4: Polish

- [X] T005 Docs: `scripts/build-site.js` header, `PERFORMANCE-STANDARDS.md` budget prose and table, `docs/ARCHITECTURE.md` (FR-010)
- [X] T006 docs-steward maintain run with the plan approved by the team lead; `.documentation/project.json` `root` back to `"."` (FR-011)
- [X] T007 `npm test` from the root; both sizes measured against `main` rebuilt at PR time; demo plan in `scratchpad/demo-213/plan.json`; PR with sizes, tests and release note
