# Tasks: Move the site and every reference for the productline repository name

**Input**: `specs/063-productline-paths/`
**Tests**: `test/old-address.test.js`, `test/build-pages.test.js`, `test/pages-root.test.js`, `products/eventline/test/site.test.js`, `products/eventline/test/docs-site.test.js`.

## Phase 1: Setup

- [ ] T001 Run `npm test` and record the bundle sizes before changes

## Phase 2: Foundational

- [ ] T002 Tests: `test/old-address.test.js` fails on the old address, the old repository name and bare `/eventline/` outside the historical records, with a self-check of the patterns; `test/pages-root.test.js` guards `site` as well as `root`
- [ ] T003 Tests: `test/build-pages.test.js` checks the artifact layout, the refusal when `root` is not below `site`, and that the products page links only to `eventline/` and names no other product
- [ ] T004 Set `site` and `root` in `pages.json`

## Phase 3: User Story 1 and 2 - Layout and products page (P1)

- [ ] T005 [US1] Derive the layout in `scripts/build-pages.js` and refuse a `root` not below `site`
- [ ] T006 [US2] Add `pages/index.html`
- [ ] T007 [US1] Mount the artifact at `site` in `scripts/a11y.js`
- [ ] T008 [US1] Update step names and comments in `.github/workflows/pages.yml` and `ci.yml`

## Phase 4: User Story 3 - References (P1)

- [ ] T009 [US3] Replace the old address and repository name in package metadata, READMEs, `CONTRIBUTING.md`, `publish.yml`, the docs site config and sync script, the landing page, `robots.txt`, `sitemap.xml`, `lib/rules/index.js` and the tests that assert them
- [ ] T010 [US3] Update `products/eventline/docs/ARCHITECTURE.md` and the root `README.md` to the new layout and paths
- [ ] T011 [US3] Run `node products/eventline/scripts/build-site.js` and `UPDATE_GOLDENS=1 node --test products/eventline/test/guarantee.test.js`; check the golden diff is URL-only

## Phase 5: Polish

- [ ] T012 `npm test`, bundle sizes after, docs build, `node scripts/a11y.js` over the artifact
- [ ] T013 Serve the artifact at `/productline/`, check the pages and share links in Chromium, and crawl links and anchors
- [ ] T014 docs-steward maintain plan for the doc edits, approved by the owner

## Dependencies

T002 and T003 before T004 to T011; T011 after T009; T012 to T014 last.
