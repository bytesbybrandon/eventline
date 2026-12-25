# Tasks: productline's app shell and the early test

**Input**: `specs/071-productline-app-shell/`
**Tests**: required by SC-001 to SC-005: productline's Playwright specs in `products/productline/app/e2e-productline/`, written before the code they test within each story; archline's suite in `e2e/` runs unchanged.
**Scope**: the move, the second build, the shell, CI, Pages, the dev server and the docs that name the app's path; no change to any engine, to `pages/index.html` or to eventline's app.
Paths below are inside `products/productline/app/` unless they start at the repository root (`/`).

## Phase 1: Setup (commit 1, the pure move)

- [X] T001 `git mv products/archline/app products/productline/app`; in `package.json` set `name` to `productline-app`; in `/package.json` replace the workspace `products/archline/app` with `products/productline/app`
- [X] T002 Update `/package-lock.json` as research R12 says (delete `products/archline/app`, add `products/productline/app`, rename `node_modules/archline-app`, keep `products/productline/node_modules/eventline-axi`), revert the unrelated flag flips by hand, then `npm ci` on a clean tree and check `createRequire` from `package.json` resolves `eventline-axi/parser` to the 1.29.0 tarball; restore any bin file mode `npm ci` changes
- [X] T003 [P] Point every path at the new folder: `/scripts/build-pages.js` (source and messages), `/test/build-pages.test.js`, `/scripts/dev.mjs`, `/.github/workflows/ci.yml` (app job working directories and artifact paths, disclosure list `products/productline/app`), `/.github/workflows/pages.yml`, `e2e/visual/run.mjs`, `e2e/visual/capture-dyad.mjs`, `/products/archline/test/dependencies.test.js` (`appRoot`)
- [X] T004 [P] Run docs-steward in maintain mode for the FR-013 path edits (`/AGENTS.md`, `/AI_RULES.md`, the AGPL-3.0-only exception in `/README.md`, `/products/archline/README.md`, a moved note on `/products/archline/docs/adr/0021-browser-app-in-app.md`, `/products/eventline/docs/ARCHITECTURE.md` preview steps); send the plan hash and exact edits to the team lead and apply them only on the owner's word; set `.documentation/project.json` root back to `.`
- [X] T005 Verify the move: root `npm test`, `npm test --workspace products/productline` picks up no file under `app/`, `npm run lint`, `npm run typecheck`, `npm run build` (record the three route weights), `npm run e2e` in local Chromium (record passed and skipped); `git diff --stat -M` shows no app source change
- [X] T006 Commit, push, open the pull request as a draft; wait for the `archline app` job to finish and record its result and run address in the pull request body; stop and report to the team lead if the pixel checks fail (FR-003)

## Phase 2: Foundational (commit 2 starts here; blocks every story)

- [X] T007 Add `"productline": "/productline/app/"` to `/pages.json`; in `/scripts/build-pages.js` copy `products/productline/app/dist-productline` to that folder and refuse a value not below `site` or equal to `root` or `archline`; tests for the layout and each refusal in `/test/build-pages.test.js`
- [X] T008 Split the workspace: move the body of `src/pages/Index.tsx` unchanged into `src/components/archline/Workspace.tsx`, taking the document controller and an optional Model tab as props; `src/pages/Index.tsx` keeps its path and default export and wires `useArchlineDocument`; run archline's suite (research R3)
- [X] T009 Route tables: `src/route-tables/archline.tsx` (today's routes and lazy pages), `src/route-tables/productline.tsx` (`/` and `ProductlineNotFound`), `src/route-tables/same-export.ts` (type-only), `src/pages/ProductlineNotFound.tsx`; `src/App.tsx` imports `<Routes>` from `@/route-table`; `src/routes.ts` gains `PRODUCTLINE_ROUTES`; `tsconfig.app.json` maps `@/route-table` (research R2)
- [X] T010 `vite.config.ts`: `base`, route copies, `outDir` and the `@/route-table` alias by mode, the alias before `@`; `define` `__ARCHLINE_BASE__`; the FR-004 plugin over `this.getModuleIds()` with research R3's two lists, failing the build on a leak and able to print the graph; `package.json` `build` runs both builds then the route weight check
- [X] T011 `scripts/check-route-weights.mjs` checks both builds' manifests, productline's `/` against 285 kB (FR-005); compare archline's `dist/` file list and route weights with T005's figures (within 0.5 kB, research R2)
- [X] T012 [P] `src/lib/preferences.ts` with `prefKey(name)` per `data-model.md` Preference keys; `src/hooks/use-animate-preference.ts` and `src/hooks/use-drawer-width.ts` take their keys from it (research R4)
- [X] T013 [P] `src/lib/project.ts` (re-exports), `src/lib/project-store.ts` (storage looked up on each call, `Date.now`, `crypto.randomUUID`, a scheduler returning its cancel function, `import type { Notice }`) and `src/types/productline.d.ts`; `package.json` gains the dependency `productline-project` (research R10)
- [X] T014 `eslint.config.js`: the four file groups of research R10, ignore `dist-productline`; `scripts/check-engine-rule.mjs` lints one sample per group and expects exactly the listed reports
- [X] T015 [P] `AppHeader.tsx` items Reset, Open JSON, Export JSON, Share and docs optional, hidden when absent, and a `homeLabel` prop; `ArchReference.tsx` docs link from `__ARCHLINE_BASE__` (research R11, FR-050)
- [X] T016 [P] `e2e/serve.mjs` serves every build that exists at its address; `playwright.productline.config.ts` (port 4233, `testDir` `./e2e-productline`, its own report folders) and the `e2e:productline` script; `tsconfig.node.json` includes both; `.gitignore` lists `dist-productline` and the report folders; `e2e/visual/image.mjs` leaves `dist-productline` out (research R9, R15)
- [X] T017 `/.github/workflows/ci.yml` app job runs `npm run e2e:productline` after `npm run e2e`, keeping the name `archline app`, with both suites' reports in the failure artifact; `/scripts/dev.mjs` serves the productline build at its address with its own `cacheDir` (FR-007, FR-008)
- [X] T018 `src/hooks/use-project.ts`: `data-model.md` Tab state (`record`, `base`, `lastGood`, `opened`, `shown`, `history`, `notice`, `storageOk`, `readOnly`, `unreadable`); open order of FR-020 with `productline.v1.meta` `last`; `#project=<id>` written once saved; the wrapped `onEnd` adopting `mine` (research R7); `pagehide` flush
- [X] T019 `src/pages/Project.tsx` and `src/components/productline/ModelPanel.tsx`: the Model alone when Architecture is off or `unreadable`, the workspace with the Model tab when on, the Model panel open by default at every width (FR-022)

**Checkpoint**: both builds build, archline's suite passes, productline's page opens with the Model alone.

## Phase 3: User Story 1 - Add Architecture with one click (P1)

- [X] T020 [P] [US1] `e2e-productline/model-only.spec.ts`: a new project shows the text box and "Add Architecture" and nothing of Architecture; the first key creates the project and writes `#project=<id>` (`data-model.md` Model-only and workspace)
- [X] T021 [P] [US1] `e2e-productline/add-architecture.spec.ts`: US1 scenarios 2 and 3, at 1280 px and 390 px; FR-050: no Import model tab, no Reset, Open JSON, Export JSON, Share or docs item, the logo named "productline home" linking to the app's root, ArchReference's link at archline's `docs/arch-language`, Focus still there
- [X] T022 [US1] Implement Add and Hide in `src/hooks/use-project.ts` per `data-model.md` Actions and the burst (flush first, `turnOn` or `hide`, `history.change` after a write that worked)

## Phase 4: User Story 2 - Type and watch the diagram follow (P1)

- [X] T023 [P] [US2] `e2e-productline/follow.spec.ts`: in-page timing on `billing.dsl` and `twitter-pure.dsl` from `data-model.md` Timing marks (`pl:key`, `pl:drawn`); a moved box kept through a model edit; behind on a half line and gone when it is finished; a choice kept, and a position or `.arch` line naming nothing kept and named; a retyped name; a burst's timeline entry kept through a box moved after it
- [X] T024 [P] [US2] `e2e-productline/undo.spec.ts`: a burst undone in one step from the header, Ctrl+Z inside and outside the text box
- [X] T025 [P] [US2] `e2e-productline/edges.spec.ts`: empty model, Architecture added on text that does not parse, invalid `.arch` text after a model edit
- [X] T026 [US2] Implement the 140 ms redraw with `openArchitecture` and `data-model.md` Tab state.`lastGood`, `Tab state.opened` and `Tab state.shown` (research R5), the `pl:key` and `pl:drawn` marks (productline only), and the behind and unplaced line in `src/components/productline/ProjectNotices.tsx`
- [X] T027 [US2] Implement `commit(next)` per research R6 and `data-model.md` Writing an Architecture change, and undo and redo per `data-model.md` Actions and the burst

## Phase 5: User Story 3 - Reload, and a second tab (P1)

- [X] T028 [P] [US3] `e2e-productline/reload.spec.ts`: US3 scenarios 1 and 2, the second after a burst on good text has ended
- [X] T029 [P] [US3] `e2e-productline/tabs.spec.ts`: in-page timing across two pages on `performance.timeOrigin`; a moved box followed with the undo list kept; both tabs typing gives the dialog with this tab's text kept; the undo list emptied when the other tab changed the `.arch` text during a step and a burst (research R7)
- [X] T030 [P] [US3] `e2e-productline/store-results.spec.ts`: a `create` refused by full storage and retried; full storage on a later write; deleted in another tab and saved as new; `newer` and `damaged` seeded records with a confirmed discard; running and finished practice; `#project=` naming nothing (`data-model.md` Notices, `Tab state.storageOk`, `Tab state.readOnly`, `Tab state.unreadable`)
- [X] T031 [US3] Implement the `storage` event handler of research R7 (flush first, parts against the record on screen before it, redraw at once) in `src/hooks/use-project.ts`
- [X] T032 [US3] Implement every notice of `data-model.md` Notices and `Tab state.notice` in `src/components/productline/ProjectNotices.tsx`, with `keepMine`, `loadTheirs`, `create`, `discardProject`, the header's "Not saved", and the read-only text box

## Phase 6: User Story 5 - Pick another saved project (P2)

- [X] T033 [P] [US5] Extend `e2e-productline/model-only.spec.ts`: two eventline records and two practice attempts give two models and "New project"; picking one and adding Architecture leaves it readable by eventline's store
- [X] T034 [US5] Implement the list in `src/components/productline/ModelPanel.tsx` with `store.list()`, no practice attempts, picking and creating through `data-model.md` Actions and the burst

## Phase 7: User Story 4 - archline's app stays as it is (P1)

- [X] T035 [P] [US4] `e2e-productline/archline-keys.spec.ts`: seed archline's five keys, use productline (Add Architecture, type, move, style, panel width, animation), compare every key byte for byte (contract addresses-and-keys.md)
- [ ] T036 [US4] Run archline's suite against the final archline build (its `save-and-share.spec.ts` and `persistence` paths cover US4 scenario 2, a document saved before the move) and the pixel checks in CI; record the file list and route weight comparison with T005 in the pull request

## Phase 8: Polish

- [X] T037 [P] `e2e-productline/accessibility.spec.ts`: axe on the Model alone and the workspace; `node /scripts/build-pages.js` into a scratch folder and `node /scripts/a11y.js` on it (SC-005)
- [ ] T038 Run docs-steward in maintain mode for `/products/productline/README.md` (the app, its two builds, its tests), with the owner's word through the team lead before applying
- [ ] T039 Full verification: `git diff origin/main -- /pages/index.html` empty (FR-009); root `npm test`, `npm run measure` in `/products/productline`, the app's lint, typecheck, build, `e2e` and `e2e:productline`; Chromium screenshots of each acceptance demo step
- [ ] T040 Push commit 2 after T006's job finished; take the pull request out of draft once CI is green; report the address, screenshots, timings and the live demo plan to the team lead

## Dependencies

- T001 to T006 (commit 1) come first; T006 must report a finished `archline app` job before T040 pushes.
- Phase 2 blocks every story; within it T008 before T009 and T010, T010 before T011, T013 before T014 and T018, T018 before T019.
- US1 (Phase 3) before US2 and US3, which need Architecture on; US5 and US4 need only Phase 2.
- Polish last.

## Parallel examples

- Phase 2: T012, T013, T015 and T016 touch different files.
- US1: T020 and T021 together, then T022.
- US2: T023, T024 and T025 together, then T026 and T027.
- US3: T028, T029 and T030 together, then T031 and T032.

## MVP

Commit 1 and Phases 2 to 4 are the smallest useful slice: the moved app, both builds, and the diagram following typing.
Phase 5 completes the acceptance demo, and the pull request is ready for review only when every phase is done.

40 tasks: Setup 6, Foundational 13, US1 3, US2 5, US3 5, US5 2, US4 2, Polish 4.
