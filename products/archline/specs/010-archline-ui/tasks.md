# Tasks: The archline UI, built from the Dyad design

**Input**: `specs/010-archline-ui/` (spec, plan)

Every phase starts after #226's engine phases (spec 009 phases 0 to 4) are merged on `main`, on its own branch, and ends with one pull request closing nothing but referencing #232 (phase 6 closes it).
Each test task for new behavior is committed failing before the task that makes it pass.

## Phase 1: Package and engine seam (PR 1)

- [x] T001 Check the merged engine against the spec's engine contract, including that `encodeShare` takes the in-memory document and encodes it through `encodeDocument`, and that the decoded in-memory document still has `draft` for the app's readers (`Index.tsx`, the workspace panels, `design.ts`), and that `decodeDocument` accepts a share link whose `history` is missing, `null` or empty; file an engine issue for each missing item and stop if any blocks the app
- [x] T002 Add the failing checks: the `app/src` boundary rule (`.ts`, `.tsx`, `@/` alias) in `test/dependencies.test.js`, the app wiring check in `test/ports.test.js`, the `eventline-axi` pin equality test, and the `archline` key in `test/pages-root.test.js`
- [x] T003 Create `products/archline/app/` (package.json, LICENSE, configs, eslint rules naming `archline`), add it to the root workspaces, and add `exports` and `files` to `products/archline/package.json` if #226 did not
- [x] T004 Add `"archline"` to `pages.json` and derive Vite's `base`, the router's `basename` and Playwright's `baseURL` from it
- [x] T005 Pin the app's `@playwright/test` to the root `playwright` version; bring `lib/archline.ts`, `lib/engine.ts`, the `archline` declarations, `share-link.ts` (the in-memory document to `encodeShare`, `history` dropped over the limit), `persistence.ts` (through `webDocumentStore`, with `downloadDocument` writing `encodeDocument(doc)`), `report-error.ts`, `ErrorBoundary.tsx` (its `href="/"` rewritten to `import.meta.env.BASE_URL`), `SkipLink.tsx`, `NotFound.tsx`, `main.tsx`, `App.tsx` (Dyad's providers and the not-found route only) and `routes.ts` from Dyad, plus `vite-env.d.ts` (Vite client types), with every file they import (`lib/utils.ts`, `hooks/use-engine.ts`, `hooks/use-toast.ts`, `examples/*.dsl`, `site/SiteHeader.tsx`, `archline/Logo.tsx`, `AppToaster.tsx`, and the shadcn/ui `button`, `toast`, `toaster` and `tooltip`)
- [x] T006 Add the data-only route list, the route-copy Vite plugin, the no-fallback static server for Playwright, and a smoke spec that opens the listed routes directly under the base path and logs requests to other origins (SC-004, SC-006)
- [x] T007 Self-host the three font families with their OFL texts and drop the Google Fonts links
- [x] T008 Add the ESLint rule against a JSX `href` whose literal or template value starts with `/`, and the check in the app's `lint` script that the rule reports one of each (FR-009, SC-009), in each `no-restricted-syntax` block and a block for the other `src` files, with the check linting a file under `src/components/`; the `archline app` CI job and `products/archline/app` to the disclosure packages
- [x] T009 Write the ADR, amend constitution III and Additional Constraints for `app/`, name `app/` in the ARCHITECTURE guardrail, rewrite the FRONTEND guardrail to the Dyad design, and point the README License exception at `app/`; run root `npm test`, archline's tests and the app job; open PR 1

## Phase 2: The workspace (PR 2)

- [x] T010 Copy the 25 workspace specs, the storage test of `error-screen.spec.ts` and the workspace tests of `accessibility.spec.ts` from Dyad with only the base path changed; commit them failing
- [x] T011 Bring `pages/Index.tsx`, `components/archline/*`, the workspace hooks and libraries; add the `/app` route to the route list and `App.tsx`; rewrite eventline links and the plain `href` addresses in `AppHeader.tsx` and `ArchReference.tsx` from the base path; in-memory `doc.draft` readers stay as T001 found them
- [x] T012 Make every workspace spec pass; list each assertion changed by a #226 decision, with the decision, in the PR
- [x] T013 Report compressed JavaScript for `/app` (SC-007); open PR 2

## Phase 3: The landing page and the docs (PR 3)

- [x] T014 Copy `site.spec.ts` (without the version 4 link test) and the site tests of `accessibility.spec.ts`, reaching `/nowhere` from a listed route inside the app, and the failed-chunk test of `error-screen.spec.ts`; commit them failing
- [x] T015 Bring the landing page, the docs pages and their components, with eventline links on the productline address; add `/`, `/docs` and `/docs/<slug>` to the route list and `App.tsx`; bring `use-share-links.ts` with the page address passed to `shareHash` rewritten from the base path, keeping `useAppLink`'s `to` as `/app#m=...`, and drop `useForwardShareLink` and its call in `Landing.tsx` (no back-compat)
- [x] T016 Move `DESIGN.md`, `PRODUCT.md`, `design-binding.json` and `docs/design-gaps.md` into `app/`, updated to archline's paths and gaps
- [x] T017 Report compressed JavaScript per route and compare the landing page with 200 kB (SC-007); open PR 3

## Phase 4: Pixel checks against Dyad (PR 4)

- [x] T018 Write `app/e2e/visual/capture-dyad.mjs` and capture every scene of the plan at both viewports from Dyad at `e073b39` in the pinned Playwright image, answering the Google Fonts stylesheet with the app's `@font-face` rules rewritten to `fonts.gstatic.com` addresses, answering those from `app/public/fonts` with `Access-Control-Allow-Origin: *`, and, after `document.fonts.load` for each family, failing if a font request goes unanswered or a family has no loaded `FontFace` (FR-018)
- [x] T019 Write `app/e2e/visual.spec.ts` with 0 differing pixels outside listed masks, mask the diagram canvas in the Dyad comparison and compare it with archline's own references recorded once from `main` (spec decision 10), and run it in the same image in CI
- [x] T020 Fix every visual defect it finds in the app; mask each difference caused by a #226 decision and list it under Pixel check masks in the spec; open PR 4

## Phase 5: Retire `site/` (PR 5)

- [x] T021 Remove `site/` (with its vendored kernel and LICENSE), `test/vendor.test.js` and the site-only `scripts/build-site.js`; drop the site rules from `test/ports.test.js` and `test/dependencies.test.js` and `site` from `measure`
- [x] T022 Amend constitution III, VI and Additional Constraints to drop `site/` (minor version); update the ARCHITECTURE, FRONTEND and TEST-STRATEGY guardrails, `docs/architecture/README.md` and the README
- [x] T023 Run `docs-steward maintain`; confirm goldens unchanged; open PR 5

## Phase 6: Publish (PR 6)

- [ ] T024 Extend `test/build-pages.test.js` for the archline layout and the products page's two entries; commit it failing
- [ ] T025 Extend `scripts/build-pages.js`, build the app in `pages.yml` and `ci.yml`, open pages with reduced motion in `scripts/a11y.js`, and list archline on `pages/index.html`
- [ ] T026 Update `AGENTS.md` and `docs/guardrails/RELEASE.md`
- [ ] T027 Request every listed route (including `/docs`) from the assembled tree and expect 200; run `scripts/a11y.js` on the assembled tree, `open-source-readiness` and the disclosure review; attach the results to PR 6
- [ ] T028 Cite the owner's go-live approval of 2026-12-22 in PR 6, merge on green, and check every route at https://bytesbybrandon.github.io/productline/archline/ after the Pages deploy
