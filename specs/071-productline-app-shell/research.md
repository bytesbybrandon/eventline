# Research: productline's app shell and the early test

## R1: Move the app, or make a new one that imports archline's components

Decision: move `products/archline/app` to `products/productline/app` with `git mv` and build it twice (spec D1).

Evidence, from a throwaway spike on 2026-12-25 on `origin/main` at `d51d7c6`:
- After `git mv`, renaming the package to `productline-app`, adding `"productline": "/productline/app/"` to `pages.json`, and choosing `base`, routes and `outDir` from Vite's mode in `vite.config.ts`, `vite build` and `vite build --mode productline` both built.
- `scripts/check-route-weights.mjs` on archline's build gave `/` 160.10 kB, `/docs/<slug>` 173.42 kB and `/app` 259.89 kB, the figures before the move.
- archline's whole e2e suite ran unchanged against the moved archline build in local Chromium 1255 (a local config pointing `executablePath` at it, not committed): 88 passed, 84 skipped.
  The 84 are the pixel checks, which skip outside the pinned Playwright image; there is no Docker on the lane's machine, so CI is the only place they run.
- archline's app is not a library: its components reach each other through the `@/` alias, Tailwind's content globs and `src/styles/theme.css`.
  A second app importing them would need its own copy of every config, and it would fail two guards: `products/archline/test/dependencies.test.js` refuses an app import that leaves `app/`, and `test/product-boundaries.test.js` refuses a path import into another package.

Alternative rejected: keep the app in `products/archline/app` and add the productline build there.
It is smaller today, but it leaves productline's app inside archline's folder after archline's app is retired (lane C5), so the move would happen later anyway.

## R2: One source, two builds

Decision: Vite's `mode` picks the build.
`vite build` is archline's, `vite build --mode productline` is productline's; the app's `build` script runs both, then the route weight check.

| | archline | productline |
|---|---|---|
| `base` | `pages.json` `archline` | `pages.json` `productline` |
| Routes (`src/routes.ts`, data for the route copies) | `ROUTES`, as today | `PRODUCTLINE_ROUTES`: `/` |
| Route table (`@/route-table`) | `src/route-tables/archline.tsx` | `src/route-tables/productline.tsx` |
| `outDir` | `dist/` | `dist-productline/` |

`src/App.tsx` keeps the router and the error boundary and imports its `<Routes>` from `@/route-table`, an alias that `vite.config.ts` points at one of the two files by mode, placed before the `@` alias.
Each table file statically imports only its own pages, so the other build's pages never enter the module graph.
The spike's first try chose the table with `import.meta.env.MODE` inside `App.tsx` instead: the unused branch folded away in the output, but the statically imported landing page stayed in productline's module graph, and modules such as `use-share-links.ts` and `TitleBlock.tsx` were still listed in the chunk's modules at length 0 (plan review, 2026-12-25), so a check of the graph could not tell them apart.
With the alias there is nothing to fold.
For `tsc`, `tsconfig.app.json` maps `@/route-table` to the archline file, which has the same export as the productline file; a type-only test file imports both, so a change to either file's export fails the typecheck.

productline's table has two routes: `/` (the project page) and a catch-all `ProductlineNotFound`, a page in `src/pages/` with the workspace's plain layout and one link to the app's root; it does not use archline's `NotFound`, which brings `SiteHeader` and a link to `/docs`.

archline's output: the split of the workspace (R3) and the alias change archline's modules, so its bundles are not byte for byte the same; the claim is that archline's build behaves the same, shown by:
- the same list of files in `dist/` apart from hashed names, compared with the move commit's build;
- route weights for `/`, `/docs/<slug>` and `/app` within 0.5 kB of the move commit's figures, recorded in the pull request;
- archline's e2e suite and the pixel checks, unchanged, passing in CI on both commits.

## R3: Keeping each build's code out of the other (FR-004)

Decision: a small plugin in `vite.config.ts` reads `this.getModuleIds()` in its `generateBundle` hook, the complete transitive module graph of the build, and fails the build when a forbidden module is in it.
- The productline build must not contain `src/route-tables/archline.tsx`, `src/pages/Landing.tsx`, `src/pages/Docs.tsx`, anything under `src/components/site/` or `src/components/docs/`, `src/lib/persistence.ts`, `src/lib/rejected-document.ts`, `src/lib/share-link.ts`, `src/hooks/use-archline-document.ts` or `src/hooks/use-share-links.ts`.
- The archline build must not contain `src/route-tables/productline.tsx`, `src/pages/Project.tsx`, `src/hooks/use-project.ts`, `src/lib/project.ts`, `src/lib/project-store.ts`, or any module whose resolved path is below `products/productline/src/`.
  The store resolves through the workspace link to its real path, so the module id is that path, never the package name `productline-project`.

The check runs inside every `vite build`, so `npm run build` fails on a leak; a second plugin option makes it list the graph, which the pull request uses to show each build's graph is clean.
A text search of the bundles would not do: `productline-project` itself holds the string `archline.document`, because the store reads that key to offer archline's design (spec 069 FR-038), and reading is allowed.

To keep archline's document modules out of the productline build, archline's workspace page is split:
- The workspace body moves from `src/pages/Index.tsx` to `src/components/archline/Workspace.tsx` and takes the document as props.
- `src/pages/Index.tsx` keeps its path and its default export, and only wires `useArchlineDocument` to `Workspace`, so archline's route weight entry stays the same.
- `src/pages/Project.tsx` wires the project hook to the same `Workspace`.

## R4: Never writing archline's keys (FR-042)

archline's app reads five keys: `archline.document` (`src/lib/persistence.ts`), `archline.document.rejected` (`src/lib/rejected-document.ts`), `archline.animate` (`src/hooks/use-animate-preference.ts`) and `archline.drawer.left` and `archline.drawer.right` (`src/hooks/use-drawer-width.ts`).
R3 keeps the first two out of the productline build.
The other two hooks are shared by the workspace in both builds, so their keys come from one adapter, `src/lib/preferences.ts`: `prefKey("animate")` is `archline.animate` in archline's build and `productline.v1.ui.animate` in productline's, and likewise `drawer.left` and `drawer.right`.
The adapter is the only file of the two hooks' code that names a key, so archline's keys are unchanged byte for byte.
An e2e spec (User Story 4 scenario 3) serves both builds on one origin, seeds archline's five keys, works in productline, and compares them.

## R5: The redraw, "behind", and the last good text

The store writes one record per burst, 2 seconds after the last key, so `project.drawn` in storage lags the typing.
The project hook keeps `lastGood`: the stored `drawn`, or the stored text when it draws, when the project opens, then each text that draws.
140 ms after the last key it calls `openArchitecture({ ...record, text, project: { ...record.project, drawn: lastGood } }, { parse })`:
- `from: 'text'` draws, and that text becomes `lastGood`.
- `from: 'drawn'` draws the last good diagram, with "Behind the model" and the first error of `translate(text)`, which carries the parser's line.
- `ok: false` (the gate or `decodeDocument` refusing) keeps the diagram on screen and shows the diagnostics; the Arch tab shows the text with its error, as archline's ArchPanel already does for its own text.

A change from another tab redraws at once (FR-043), with no 140 ms timer.

## R6: Writing Architecture changes back (FR-034)

Every workspace action already produces a new `ArchDocument` through the engine (archline's `commit(next)`).
In productline, `commit(next)` runs, in this order:
1. `history.flush()`, and act on its result (R7); on `conflict` or `deleted`, stop: the change is not made, and the notice says why.
2. Take the record as it is after the flush, `current`: the burst's write result adopted on screen (R7), so its timeline holds the entry the burst wrote.
3. Map the document to the part: `encodeDocument(next)` gives `arch`, `positions` and `history`; `after = current` with `architecture.text = arch`, `positions`, and `timeline = current.timeline` plus only the entries of `history` whose `id` is not in the timeline of the document the action started from.
4. `store.write(base, after)`; only when it worked, `history.change(current, after)` records the step, and `base` and the screen take the result.

Step 3 is what keeps the burst's entry: the action's document was built before the burst was written, so its `history` lacks that entry, and the store's timeline merge removes an entry that is in `base` but not in `next`.
The plan review reproduced the loss with the store alone: a burst writes its entry, then an Architecture change written from a document built before the burst removes it.
`e2e-productline/follow.spec.ts` runs exactly that sequence in the app: it types a burst, waits for its entry in the stored timeline, moves a box, and checks the entry is still there and the box moved.
`encodeDocument` also writes `source`, which is ignored, so an Architecture change never touches the model's text (spec 069 FR-015).
The store bumps `architecture.rev` when the text changed, and merges positions as its contract says.

## R7: Bursts, tabs and conflicts (FR-041 to FR-044)

`createHistory`'s `onEnd` is wrapped so every burst write passes through one handler, which on success adopts `mine` (this tab's version, with the timeline entry the burst added, merged by the store into `record`) as what is on screen, takes `record` as `base`, and reopens the shown document from it; on `conflict` it keeps this tab's record and opens the dialog.

Every action that ends a burst calls `history.flush()` itself first and stops on `conflict` or `deleted`, never relying on the flush inside another `history` call: undo and redo, each Architecture change (R6), Add and Hide Architecture, picking or creating another project, and a change from another tab.
No undo step is recorded before the store's result for that write is known.
For undo and redo this means `const r = history.flush()`, stop on a failed `r`, then `history.undo()` and `store.apply(from, to)`.

On a `storage` event for the open record:
1. Keep `before`, the record on screen before anything runs.
2. Call `history.flush()`; when it returns `conflict`, open the dialog with this tab's text kept on screen, take nothing from storage, and stop.
3. Read the stored record and work out the changed parts against `before`, never against the base the flush just wrote: `model` when the text differs, `architecture` when its text differs, `positions` otherwise.
   Against the post-flush base, this tab's own burst would hide the other tab's text change, and `external` would keep undo steps that FR-023 says must go (reproduced by the plan review with the store alone).
4. Call `external(stored, parts)`, adopt the stored record as `base` and on screen, and redraw at once.

`e2e-productline/tabs.spec.ts` covers the case: a step on tab A's list, a burst under way in A, tab B changes the `.arch` text and saves; after A takes B's record, A's undo list is empty, which the spec reads as the header's Undo button being disabled.

"Keep this tab's version" calls `store.keepMine(mine)`; "Load the other one" calls `store.loadTheirs(id)` and `external(record, ['model'])`.

A new project is created with `store.create` on its first key or change, before `history.edit`, so `writeBurst` always has a stored record (a burst on an unsaved record would come back `deleted`).
When `create` returns `storage`, the project stays unsaved, the `storage` notice shows, `history.edit` does not run, and the next key tries `create` again.

## R8: Timing in the page (SC-001)

The project hook marks `performance.mark("pl:key")` on each key in the text box, and `Workspace` marks `performance.mark("pl:drawn")` in an effect after the canvas renders a new view, only in productline's build (`import.meta.env.MODE`), so archline's build has no mark.
The e2e spec reads `performance.getEntriesByType("mark")` and takes the first `pl:drawn` after the last `pl:key`.
For two tabs, both pages share one `performance.timeOrigin` base: the spec adds each page's `timeOrigin` to its marks.
Playwright's polling interval never enters the figure.
These specs run in the productline suite, which CI's app job runs in the pinned image (FR-007).

## R9: Tests and servers

`e2e/serve.mjs` serves every build that exists: `dist/` at the archline address and `dist-productline/` at the productline address.
One server can then serve both builds on one origin for R4's spec, and archline's suite is unaffected because nothing in it opens the productline address.
productline's specs live in `e2e-productline/`, with `playwright.productline.config.ts` on port 4233 and the app script `e2e:productline`.
archline's `playwright.config.ts` keeps `testDir: "./e2e"`, so neither suite picks up the other's specs.

## R10: Guards for the store (FR-011, FR-012)

The adapters are `src/lib/project.ts`, which re-exports what the app uses of `productline-project` (as `src/lib/archline.ts` does for the engine), and `src/lib/project-store.ts`, which builds the store (as `src/lib/persistence.ts` does for archline's document).
`project-store.ts` never touches `localStorage` at load: it passes the store a storage object whose methods look `localStorage` up on each call, so a blocked storage throws inside the store's own `try`, which turns it into a `storage` result and notice, not a crash at startup.
Its scheduler is `(fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); }`, the cancel function `createHistory` needs; the clock is `Date.now`, the ids `crypto.randomUUID`, the parser `eventline-axi/parser`.
It imports `Notice` with `import type`, so no runtime import of a view module comes with it.

`eslint.config.js` uses four file groups, because flat config replaces a rule's options per block:

| Files | `no-restricted-imports` |
|---|---|
| views: `src/{components,pages,docs}/**` (not `ui/`) | `archline-axi` and `productline-project` as paths, and the `adapters` pattern with `@/lib/persistence`, `@/lib/engine` and `@/lib/project-store` |
| the other `src/**` files except the adapters | `archline-axi` and `productline-project` as paths |
| `src/lib/archline.ts`, `src/lib/engine.ts` | `productline-project` only |
| `src/lib/project.ts`, `src/lib/project-store.ts` | `archline-axi` only |

`scripts/check-engine-rule.mjs` lints one sample per group and expects exactly the listed reports: a view importing each of the two packages and `@/lib/project-store`, a hook importing each package, `src/lib/archline.ts` importing `productline-project`, and `src/lib/project.ts` importing `archline-axi`.
`productline-project` ships no types, so `src/types/productline.d.ts` declares what `src/lib/project.ts` re-exports, as `src/types/archline.d.ts` does for the engine.

## R11: The links the productline build changes (FR-050)

- **Logo:** `AppHeader`'s logo links to `/`, which the router puts under each build's base, so in productline it already reaches productline's root; its label becomes a prop, "archline home" in archline and "productline home" in productline.
- **Header items:** Reset, Open JSON, Export JSON, Share and the docs item become optional props, and are hidden when absent.
- **`.arch` docs link:** ArchReference's link uses a build-time constant `__ARCHLINE_BASE__` (Vite `define`, from `pages.json` `archline`) in place of `import.meta.env.BASE_URL`; in archline's build the two are equal, so its address does not change.

## R12: The lockfile

The move renames two entries and adds one dependency:
- `products/archline/app` is deleted (the extraneous entry `npm install` leaves) and `products/productline/app` added, named `productline-app`;
- `node_modules/archline-app` becomes `node_modules/productline-app`;
- the app gains the workspace dependency `productline-project`;
- the new `products/productline/node_modules/eventline-axi` entry, the 1.29.0 tarball the app pins, is kept.

`npm install` on this machine also flipped 75 unrelated `dev` and `devOptional` flags; those lines are put back by hand, and nothing else is changed.
The check is `npm ci` from a clean tree, then `createRequire` from the app's `package.json` resolving `eventline-axi/parser` to the tarball's 1.29.0.
With that entry, `productline-project`'s own tests also load the 1.29.0 tarball rather than the registry copy its `^1.29.0` range allowed; it is the version those tests were written against and the one the app runs, so the store is tested on the parser it ships with.
`@playwright/test` stays at the version the pinned image's tag names (`ci.yml`, `e2e/visual/image.mjs`, and archline's `dependencies.test.js`).

## R13: Documentation

FR-013's files are edited in the commit that makes them wrong: the move commit for paths, and the shell commit for `products/productline/README.md`, which today says the app "comes in a later change".
Each doc change goes through the docs-steward skill in maintain mode, whose approval gate goes to the owner through the team lead.
No file is added to `products/eventline/docs/`.

## R14: Order of the two commits in CI

`ci.yml` cancels a run when a newer one starts on the same ref (`cancel-in-progress`), so commit 2 is pushed only after commit 1's `archline app` job has finished, and its result, with the run's address, is recorded in the pull request.
The job keeps its check name, `archline app`, which branch protection and the pull request history refer to; it gains the productline suite as a second step.

## R15: Config the second build touches

- `tsconfig.node.json` includes `playwright.productline.config.ts` and `e2e-productline/**/*.ts`.
- `eslint.config.js` ignores `dist-productline`.
- `e2e/visual/image.mjs` leaves `dist-productline` out of the repository copy, as it does `dist`.
- The CI app job's failure artifact holds both suites' `playwright-report` and `test-results`; productline's config writes them to `playwright-report-productline/` and `test-results-productline/`, which the app's `.gitignore` lists.
- `e2e-productline/reload.spec.ts` lets a burst on text that draws end before it types the half line and reloads, so the stored `drawn` is the good text and the reload tests that path.
