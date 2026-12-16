# Tasks: Link the app from the landing page and give each thing one name

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [quickstart.md](./quickstart.md)
**Tests**: requested by FR-010.

## Phase 1: Setup

- [X] T001 Run `npm test` on the unchanged copy and record the pass count

## Phase 2: Foundational

- [X] T002 In `docs-site/` only, run `npm ci`, then `npm install astro@^7.4.7` (research R3), and confirm only `docs-site/package.json` and `docs-site/package-lock.json` changed and `@astrojs/starlight` stays `^0.42.10`

## Phase 3: User Story 1 - Open the app from the top of the landing page (P1)

**Goal**: the top bar button opens the app on every width.
**Independent test**: quickstart step 4.

- [X] T003 [US1] Tests: the `.cta--bar` link has `href="app/"`, its text is "Open the app" with "Open the " in a `cta__long` span inside one wrapping span (so the flex link keeps the space), the footer has an "App" link to `app/`, and `id="play"` remains, in `test/playground.test.js` (data-model.md rows: top bar `.cta--bar`, footer new, Invariants)
- [X] T004 [US1] Change the top bar `.cta--bar` link to `<a class="cta cta--bar" href="app/"><span><span class="cta__long">Open the </span>app</span></a>` and add `<a href="app/">App</a>` to the footer in `site/index.html` (data-model.md: top bar `.cta--bar`, footer new)
- [X] T005 [US1] Add a `@media (max-width: 360px)` rule that visually hides `.cta__long` (clipped, still read by screen readers) in `site/site.css` (research R1)
- [X] T006 [US1] Measure the top bar at 320 by 568, 375 by 667 and 1280 by 800 with headless Playwright on a file URL, saving screenshots and the bounding boxes for the PR

## Phase 4: User Story 2 - One name for each thing (P1)

**Goal**: the section is "Write one", the app is "app", everywhere.
**Independent test**: the SC-002 search prints nothing.

- [X] T007 [US2] Tests: the top bar nav and the footer link "Write one" to `#play`, no "Playground" label remains in `site/index.html`, `Header.astro` labels its app link "App", `Hub.astro` reads "Open the app", in `test/playground.test.js`
- [X] T008 [P] [US2] Tests: `docs-site/src/code/open-in-playground.mjs` contains `'Open in the app'` and not `Open in playground` (read as text, research R2), in `test/docs-site.test.js`
- [X] T009 [US2] Change the nav "Playground" to "Write one", the footer "Playground" to "Write one" and the copy-status link to "write your own" in `site/index.html` (data-model.md: top bar nav, footer, copy-status hint link)
- [X] T010 [P] [US2] Change the link text "Playground" to "App" in `docs-site/src/components/Header.astro` (data-model.md: Header.astro)
- [X] T011 [P] [US2] Change "Open the modeling app" to "Open the app" in `docs-site/src/components/Hub.astro` (data-model.md: Hub.astro)
- [X] T012 [P] [US2] Change the link text, plugin `name` and two comments to "Open in the app" in `docs-site/src/code/open-in-playground.mjs` (data-model.md: open-in-playground.mjs)
- [X] T013 [P] [US2] Apply the FR-003 wording in `README.md`, `docs/ARCHITECTURE.md`, `PERFORMANCE-STANDARDS.md` and `CONTRIBUTING.md`, one sentence per line, no em dashes
- [X] T014 [US2] Run the SC-002 search and keep its output for the PR

## Phase 5: User Story 3 - Share links keep working (P1)

**Goal**: `#play` addresses open as on `main`.
**Independent test**: quickstart step 5.

- [X] T015 [US3] Open `site/index.html#play=<base64url>` and `site/app/index.html#play=<base64url>` in headless Playwright and confirm both editors hold the model; existing `test/app-session.test.js` hash tests pass unchanged

## Phase 6: User Story 4 - Close the two astro alerts (P2)

**Goal**: astro at 7.4.7 or later within 7; css-what explained.
**Independent test**: quickstart steps 6 and 7.

- [X] T016 [US4] Run `npm run build` in `docs-site/` and confirm the built header shows "App" and a code block shows "Open in the app"
- [X] T017 [US4] Record the locked astro version and the css-what chain (research R4) for the PR body

## Phase 7: Polish

- [X] T018 Run `node scripts/build-site.js`, confirm no diff and `git diff --quiet origin/main -- site/eventline.js`, and record the gzip size of `site/eventline.js`
- [X] T019 Run `npm test`, then stage as CI and run `node scripts/a11y.js disclosure/pages`
- [ ] T020 Open the PR to `main` with the release note and evidence in the body, no version bump, and watch CI to green

## Dependencies

- T001 and T002 first; T016 needs T002 and T010 to T012.
- Within each story, tests (T003, T007, T008) come before their edits.
- T004 and T009 both edit `site/index.html`, so they run in order.
- T018 to T020 come last.

## Parallel Examples

- US2: T010, T011, T012 and T013 touch different files and can run together after T007 and T008.

## Implementation Strategy

MVP is User Story 1: the app is reachable from the first screen.
User Story 2 follows in the same PR because the top bar button and the nav share one file.
Total 20 tasks: Setup 1, Foundational 1, US1 4, US2 8, US3 1, US4 2, Polish 3.
