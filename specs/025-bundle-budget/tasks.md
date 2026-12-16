# Tasks: Keep the browser bundle within its budget as the language grows

**Input**: `specs/025-bundle-budget/`
**Tests**: in `test/site.test.js`, with the preload `test/fixtures/no-terser.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and measure `site/eventline.js` per FR-004b before changes
- [X] T002 Replace the `node_modules` symlink in this copy with a real install, and add terser 5.51.4 exactly to `devDependencies` with `package-lock.json` updated (FR-002)

## Phase 2: User Story 1 - The bundle has room for the next features (P1)

- [X] T003 [US1] Tests: three-profile `check` comparison and `RULES` equality in the bundle comparison test (FR-005); missing-terser test with `test/fixtures/no-terser.js` (FR-001b), in `test/site.test.js`
- [X] T004 [US1] Delete the line-oracle test and its `derives` helper from `test/site.test.js`, and delete `test/strip-comments.test.js` and `scripts/strip-comments.js` (FR-001c)
- [X] T005 [US1] In `scripts/build-site.js`: load terser up front with the FR-001b stop, drop `stripComments`, minify the whole bundle with the FR-001 options in an async `main` (FR-001, FR-001a); run `node scripts/build-site.js`
- [X] T006 [US1] Measure per FR-004b (at most 50,000 bytes gzip), build twice and confirm identical bytes (SC-005)

## Phase 3: User Story 2 - Visitors see the same playground and app (P1)

- [X] T007 [US2] Load the landing page playground and `site/app/` through a local server in a browser, draw each example and switch profiles, and confirm no console errors

## Phase 4: User Story 3 - The CLI and the rules reference keep every word (P2)

- [X] T008 [US3] Confirm `git diff --stat main -- lib/ docs/RULES.md specs/constitution.md` is empty and `node scripts/build-rules-doc.js` leaves `docs/RULES.md` unchanged

## Phase 5: Polish

- [X] T009 Update PERFORMANCE-STANDARDS.md lines 5, 94 and 115 and `docs/ARCHITECTURE.md` line 102 (FR-009, FR-011)
- [X] T010 Run `node scripts/measure.js scripts` for `build-site.js`, `npm test`, and the quickstart; write the PR body per FR-010

## Dependencies

T001 and T002 first; T003 and T004 before T005; T006 to T008 after T005; T009 and T010 last.
