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
| Routes (`src/routes.ts`) | `ROUTES`, as today | `PRODUCTLINE_ROUTES`: `/` |
| `outDir` | `dist/` | `dist-productline/` |
| Root component | `src/App.tsx`, as today | the same file, choosing its route table by `import.meta.env.MODE` |

Vite replaces `import.meta.env.MODE` with a string, so the unused branch folds away and its static imports are dropped (the spike's productline entry lost the landing page, 22 kB raw).
The dynamic imports behind `lazy()` do not fold away by themselves: the spike's productline build still emitted the docs chunk until each `lazy(...)` was marked `/* @__PURE__ */`, after which it was gone.

## R3: Keeping each build's code out of the other (FR-004)

Decision: a small plugin in `vite.config.ts` lists, in its `generateBundle` hook, the module ids each build must not contain, and fails the build when one is there.
- The productline build must not contain `src/pages/Landing.tsx`, `src/pages/Docs.tsx`, `src/lib/persistence.ts`, `src/lib/rejected-document.ts`, `src/hooks/use-archline-document.ts` or `src/hooks/use-share-links.ts`.
- The archline build must not contain `productline-project` or `src/lib/project*.ts`.

A text search of the bundles would not do: `productline-project` itself holds the string `archline.document`, because the store reads that key to offer archline's design (spec 069 FR-038), and reading is allowed.
To keep those modules out of the productline build, archline's workspace page is split:
- The workspace body moves from `src/pages/Index.tsx` to `src/components/archline/Workspace.tsx` and takes the document as props.
- `src/pages/Index.tsx` keeps its path and its default export, and only wires `useArchlineDocument` to `Workspace`, so archline's route weight entry and its DOM stay the same.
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
In productline, `commit(next)` maps the document to the project's part with `encodeDocument(next)`, whose JSON holds `arch`, `positions` and `history`:
`architecture = { ...current, text: arch, positions, timeline: history }`.
`encodeDocument` also writes `source`, which is ignored, so an Architecture change never touches the model's text (spec 069 FR-015).
The store then bumps `architecture.rev` when the text changed, and merges positions and the timeline as its contract says.
Each such change ends the burst first (`flush()`), is pushed to the undo list with `history.change(before, after)`, and is written with `store.write(base, after)`.

## R7: Bursts, tabs and conflicts (FR-041 to FR-044)

`createHistory`'s `onEnd` is wrapped so every burst write passes through one handler, which keeps `base` up to date and turns a `conflict` into dialog state holding this tab's record.
`history.external(record, parts)` runs its own `flush()` and drops the result, so on a `storage` event for the open record the hook calls `history.flush()` first.
- When that returns `conflict`, the dialog opens with this tab's text kept on screen, and nothing is taken from storage.
- Otherwise the hook reads the stored record, works out the changed parts against `base` (`model` when the text differs, `architecture` when its text differs, `positions` otherwise), calls `external`, adopts the record as both `base` and what is on screen, and redraws at once.

"Keep this tab's version" calls `store.keepMine(mine)`; "Load the other one" calls `store.loadTheirs(id)` and `external(record, ['model'])`.
A new project is created with `store.create` on its first key or change, before `history.edit`, so `writeBurst` always has a stored record (a burst on an unsaved record would come back `deleted`).

## R8: Timing in the page (SC-001)

The project hook marks `performance.mark("pl:key")` on each key in the text box, and the workspace marks `performance.mark("pl:drawn")` in an effect after the canvas renders a new view.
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

The adapters are `src/lib/project.ts`, which re-exports what the app uses of `productline-project` (as `src/lib/archline.ts` does for the engine), and `src/lib/project-store.ts`, which builds the store over `localStorage` with the parser, `Date.now`, `crypto.randomUUID` and a `setTimeout` scheduler (as `src/lib/persistence.ts` does for archline's document).
`eslint.config.js` gains a path entry for `productline-project`, allowed only in `src/lib/project.ts` and `src/lib/project-store.ts`, and adds `@/lib/project-store` to the `adapters` pattern, so views reach the store through `src/hooks/use-project.ts`.
`scripts/check-engine-rule.mjs` lints two more samples and expects the rule to report each.
`productline-project` ships no types, so `src/types/productline.d.ts` declares what `src/lib/project.ts` re-exports, as `src/types/archline.d.ts` does for the engine.

## R11: The links the productline build changes (FR-050)

- **Logo:** `AppHeader`'s logo links to `/`, which the router puts under each build's base, so in productline it already reaches productline's root; its label becomes a prop, "archline home" in archline and "productline home" in productline.
- **Header items:** Reset, Open JSON, Export JSON, Share and the docs item become optional props, and are hidden when absent.
- **`.arch` docs link:** ArchReference's link uses a build-time constant `__ARCHLINE_BASE__` (Vite `define`, from `pages.json` `archline`) in place of `import.meta.env.BASE_URL`; in archline's build the two are equal, so its address does not change.

## R12: The lockfile

The move renames two entries, `node_modules/archline-app` and `products/archline/app`, and the app gains the workspace dependency `productline-project`.
`npm install` on this machine also rewrote unrelated `dev` flags, so the lockfile is regenerated with `npm install --package-lock-only` and any unrelated lines are put back by hand.
`@playwright/test` stays at the version the pinned image's tag names (`ci.yml`, `e2e/visual/image.mjs`, and archline's `dependencies.test.js`).

## R13: Documentation

FR-013's files are edited in the commit that makes them wrong: the move commit for paths, and the shell commit for `products/productline/README.md`, which today says the app "comes in a later change".
Each doc change goes through the docs-steward skill in maintain mode, whose approval gate goes to the owner through the team lead.
No file is added to `products/eventline/docs/`.
