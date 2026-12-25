# Implementation Plan: productline's app shell and the early test

**Branch**: `feat/productline-app-shell` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

archline's app moves to `products/productline/app/` as `productline-app`, and its `build` script builds it twice from one source: archline's build into `dist/` at `/productline/archline/`, as today, and productline's build into `dist-productline/` at `/productline/app/` (research R1, R2).
archline's workspace page is split into a shared `Workspace` component and two thin pages: `src/pages/Index.tsx` wires archline's document hook, as before, and `src/pages/Project.tsx` wires a new project hook over the store of spec 069 (R3).
The project hook keeps the record, the last good text and the undo list, redraws 140 ms after a key, writes Architecture changes back as the project's `.arch` text, positions and timeline, follows other tabs, and turns every store result into something on screen (R5 to R7).
Each build takes its route table through a mode-dependent alias, so the other build's pages never enter its module graph, and a build plugin checks the complete graph; a preferences adapter keeps productline's preferences off archline's keys, and the lint rules gain the store's adapters (R2 to R4, R10).
archline's bundles change only because modules moved; its file list, route weights, e2e suite and pixel checks show it behaves the same (R2).
Pages, CI, the dev server and the docs follow the new path (FR-006 to FR-008, FR-013).

The work lands as two commits pushed to one pull request, opened as a draft at the first:
1. **The move**: `git mv`, the package name, the workspaces, the lockfile, and every path in config, CI, scripts and docs; no source file of the app changes.
   CI's pinned image then runs archline's pixel checks on the moved app; if they fail, the work stops and goes to the team lead (FR-003).
2. **The shell**: the second build and everything productline adds, pushed only after commit 1's `archline app` job has finished, because `ci.yml` cancels a run when a newer one starts (research R14).

## Technical Context

**Language/Version**: TypeScript 5 and React 19 in the app, built with Vite 8; plain ES modules on Node 22 for the store and scripts.
**Primary Dependencies**: those archline's app has today, plus the workspace package `productline-project` 0.0.1; no new npm package.
**Storage**: the browser's `localStorage`, only through the project store (records `eventline.app.v1.model.<id>`, the index, `productline.v1.meta`) and the preferences adapter (`productline.v1.ui.*`).
**Testing**: Playwright with axe: archline's suite in `e2e/` (`npm run e2e`) and productline's in `e2e-productline/` (`npm run e2e:productline`), both against production builds; the store's Node tests stay in `products/productline/test/`; root `npm test` for `build-pages`, archline's `dependencies.test.js` and the rest.
**Target Platform**: evergreen browsers, served from GitHub Pages with no fallback to `index.html`.
**Project Type**: a web app in a workspace monorepo.
**Performance Goals**: a typed command drawn within 300 ms of the last key on the largest example model (SC-001); the productline workspace route under 285 kB of compressed JavaScript.
**Constraints**: archline's build behaves as before (FR-003); productline's build never writes archline's keys (FR-042); views reach the engine and the store only through their adapters (FR-010 to FR-012); docs one sentence per line, no em dashes.
**Scale/Scope**: about 15 changed files for the move; for the shell, about 600 new lines of TypeScript (the project hook, two pages, the Model panel, adapters) and 10 to 12 e2e specs.

## Constitution Check

`specs/constitution.md` is eventline's; the app is not eventline's library, so I and IV apply by analogy, as archline's app spec 010 applied them.

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | no change to `products/eventline/lib/`; the store stays pure and gets storage, clock, ids and scheduler only from `src/lib/project-store.ts` | pass |
| II. The Model Is the Only Source of Truth | the model's text is kept only in `text`; Architecture never writes it (FR-034); the diagram is archline's projection of that text | pass |
| III. One Implementation | the app uses `eventline-axi/parser`, archline's engine and productline's store as they are; no copied logic | pass |
| IV. Performance | no eventline bundle changes; the redraw and the route weight are measured (SC-001, FR-005) | pass |
| V. Generated docs | no rule or `docs/` page changes; FR-013's docs go through docs-steward | pass |
| VI. Verified changes | root `npm test`, the app's lint, typecheck, build and both e2e suites, CI's pinned image for the pixel checks, Chromium screenshots | pass |

After design: unchanged; the design adds no dependency, no new storage outside the store and the preferences adapter, and no change to any engine.

## Project Structure

### Documentation (this feature)

```text
specs/071-productline-app-shell/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/addresses-and-keys.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
pages.json                                   # + "productline": "/productline/app/"
package.json                                 # workspaces: products/productline/app in place of products/archline/app
package-lock.json                            # the two renamed entries and the new workspace dependency (R12)
scripts/build-pages.js                       # copies dist-productline/ to the productline folder; refuses a bad folder
scripts/dev.mjs                              # serves the productline build at its address, mode productline
test/build-pages.test.js                     # the new layout and its refusals
.github/workflows/ci.yml                     # app job paths, both e2e suites; disclosure list
.github/workflows/pages.yml                  # builds the app at its new path
AGENTS.md, AI_RULES.md, README.md            # paths and the AGPL-3.0-only exception (FR-013)
products/archline/README.md                  # where the app is now
products/archline/docs/adr/0021-browser-app-in-app.md   # a note that the app moved; the decision text stays
products/archline/test/dependencies.test.js  # appRoot at the new path
products/eventline/docs/ARCHITECTURE.md      # its local preview steps
products/productline/README.md               # the app, its two builds and where its tests are
products/productline/app/                    # moved from products/archline/app/ (git mv)
├── package.json                 # name productline-app; dependency productline-project; build runs both builds; e2e:productline
├── .gitignore                   # + dist-productline
├── vite.config.ts               # base, routes, outDir and the @/route-table alias by mode; __ARCHLINE_BASE__; the FR-004 graph check
├── tsconfig.app.json            # @/route-table for tsc
├── tsconfig.node.json           # + the productline config and e2e-productline/
├── playwright.productline.config.ts         # productline's suite, port 4233
├── eslint.config.js             # four file groups for the two packages and the adapters (R10); ignores dist-productline
├── scripts/check-engine-rule.mjs            # one sample per file group
├── scripts/check-route-weights.mjs          # both builds; productline's / against 285 kB
├── e2e/serve.mjs                # serves every build that exists, each at its address
├── e2e/visual/run.mjs, e2e/visual/capture-dyad.mjs     # the new path
├── e2e/visual/image.mjs         # leaves dist-productline out of the copy
├── e2e-productline/             # productline's specs (data-model "Tests")
└── src/
    ├── App.tsx                  # the router and error boundary; <Routes> from @/route-table
    ├── routes.ts                # + PRODUCTLINE_ROUTES
    ├── route-tables/archline.tsx            # today's routes and lazy pages
    ├── route-tables/productline.tsx         # / and the catch-all
    ├── route-tables/same-export.ts          # type-only: both tables have one export type
    ├── pages/Index.tsx          # archline's document hook wired to Workspace
    ├── pages/Project.tsx        # the project hook wired to Workspace, or the Model alone
    ├── pages/ProductlineNotFound.tsx        # the catch-all: no SiteHeader, no docs link
    ├── components/archline/Workspace.tsx    # the body of today's Index.tsx, the document as props
    ├── components/archline/AppHeader.tsx    # optional items and home label
    ├── components/archline/ArchReference.tsx   # docs link from __ARCHLINE_BASE__
    ├── components/productline/ModelPanel.tsx   # project list, name, text box, Add or Hide Architecture
    ├── components/productline/ProjectNotices.tsx   # behind and unplaced line, conflict, deleted, unreadable and read-only notices
    ├── hooks/use-project.ts     # the project hook
    ├── hooks/use-animate-preference.ts, hooks/use-drawer-width.ts   # keys from the preferences adapter
    ├── lib/project.ts           # re-exports of productline-project
    ├── lib/project-store.ts     # the store over localStorage
    ├── lib/preferences.ts       # prefKey(name) by build
    └── types/productline.d.ts   # types for productline-project
```

Structure decision: one app package with two builds, as research R1 and R2 show; productline-only files go in `components/productline/`, and the shared workspace stays in `components/archline/` until the design tool's productline shell replaces it.

## Team-lead calls already made

- The move, the draft pull request for the pure move first, and stopping at a pixel failure (spec Clarifications).
- Never writing archline's keys, the owner running the early test, the in-page clock, the conflict ordering and read-only practice attempts (spec Clarifications, "Spec review").

## Risks

- **The workspace split changes archline's DOM.**
  `Workspace` is today's `Index` body moved as it is, with the document as props and the Model tab as an optional prop; the pixel checks in CI and archline's suite catch any change, and both run on the final pull request as well as the draft.
- **archline's bundles are not byte for byte the same after the split.**
  The pull request records `dist/`'s file list and route weights from both commits (R2); archline's suite and pixel checks run on both.
- **Burst writes and Architecture changes racing in one tab.**
  Every action flushes first and builds its write from the record after the flush (R6, R7), and specs cover the burst-then-move and the two-tab undo cases.
- **Two Vite servers on one root in `npm run dev`.**
  The productline server gets its own `cacheDir`, so the two dependency caches do not clash.
- **`node --test` in `products/productline`** could pick up files under `app/`.
  Node's default patterns match only `*.test.*`, `test-*`, `test.*` and files below a `test/` folder; `app/` has none, which the move commit checks by running the package's tests.

## Complexity Tracking

None: no principle is violated.
