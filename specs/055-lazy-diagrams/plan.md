# Implementation Plan: Load diagram kinds on demand to free the site bundle budget

**Branch**: `feat/lazy-diagrams-196` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

## Summary

`scripts/build-site.js` writes a second browser script, `site/diagrams.js`, holding the five system diagram builders, the flow builder, the graph drawing and the Mermaid and DOT export.
`site/eventline.js` keeps the parser, `check()`, the event model board, links and flow paths, replaces `system.js`, `graph.js` and `export.js` with forwarding stubs that throw `NOT_LOADED` until the split file is there, and publishes six shared modules on `window.eventline.modules` for the split file to use.
`layoutLayered` and `renderGraph` move unchanged from `lib/diagram/svg.js` to a new `lib/diagram/graph.js`, so the bundler can split whole files.
`site/playground.js` gains one loader for the split file and handles `NOT_LOADED` in `drawBoard`, the SVG download and `drawStatic`; the practice review's `findings()` becomes async.
Budgets: `site/eventline.js` at or under 62,000 bytes gzip (prototype 60,093), `site/diagrams.js` at or under 8,500 (prototype 7,384); the constitution goes from 1.2.0 to 1.3.0.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22; the browser for `site/*.js`.
**Primary Dependencies**: none new; terser (dev) as today.
**Storage**: none.
**Testing**: `npm test` from the root; `test/site.test.js` (budgets, freshness and equivalence of both bundles, bundled-module lists, `NOT_LOADED` before the load), `test/playground.test.js` (the loader and its retry rule in `node:vm` with a fake document, no timers; script tags), `test/flows.test.js` (its bundle test keeps the board only), a real-browser run for the demo (no test dependency added).
**Target Platform**: the landing page, the modeling app and its practice review; Node users of the npm package are unaffected.
**Project Type**: library plus CLI plus static site, in the npm workspace under `products/eventline/`.
**Performance Goals**: the board edit loop without links is unchanged (P0, under 50 ms at 30 kB); the split file costs one request, once per page.
**Constraints**: `lib/index.js` path stays pure and its exports unchanged; no P0 function body changes, so the move is checked by diff and `node scripts/bench.js` runs before and after, alternating main and branch; docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: one new lib file (a move), the site build, one new entry file outside the package, page code in two files, tests, budget docs, constitution.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/diagram/graph.js` requires only `layout.js`, `geometry.js` and `svg.js`; the stubs and the loader live in the build script and the page, not in `lib/` | pass |
| II. The model is the only source of truth | no drawing changes; the equivalence test compares every kind byte for byte with `lib/` | pass |
| III. One implementation | both bundles are built from `lib/`; the split file uses the main bundle's own modules, never a copy | pass |
| IV. Performance | the budget falls from 66 kB to 62 kB by owner decision (spec Clarifications), constitution 1.2.0 -> 1.3.0 (MINOR); no P0 body changes; bench before and after | pass, with the owner-approved amendment |
| V. Generated docs | no rule change; no new file in `docs/` | pass |
| VI. Verified changes | test-first; site rebuilt; bench tables and both bundle sizes in the PR | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/055-lazy-diagrams/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── browser.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
products/eventline/
├── lib/diagram/
│   ├── graph.js            new: layoutLayered and renderGraph, moved from svg.js (FR-015)
│   ├── svg.js              exports the helpers graph.js uses; loses the two functions
│   └── index.js            takes renderGraph from graph.js
├── scripts/
│   ├── build-site.js       bundle() publishes and reports modules; writes site/diagrams.js; main stubs
│   ├── diagrams-entry.js   new: the split file's entry (outside the npm package's files)
│   └── bench.js            prints site/diagrams.js beside site/eventline.js
├── site/
│   ├── eventline.js        rebuilt
│   ├── diagrams.js         new, built
│   ├── format.js           rebuilt (unchanged content expected)
│   ├── playground.js       loader, NOT_LOADED handling in drawBoard, SVG download, drawStatic
│   └── app/practice-ui.js  findings() async, its call site awaits
├── test/
│   ├── site.test.js        budgets, both bundles' freshness and equivalence, module lists, NOT_LOADED
│   ├── playground.test.js  loader, retry rule, no request for the board without links
│   └── fixtures/links-flow.dsl   new: an @link to a non-board diagram and a flow
├── PERFORMANCE-STANDARDS.md
└── docs/ARCHITECTURE.md
specs/constitution.md       Principle IV 66 kB -> 62 kB, 1.3.0
```

**Structure Decision**: keep the existing layout; the only new library file is the moved graph drawing, and the split file's entry lives under `scripts/` so the npm package (`files`: `bin`, `lib`, `examples`) does not ship it.

## Design

### The move (FR-014, FR-015)

Cut `layoutLayered` and `renderGraph`, with their budget blocks, from `lib/diagram/svg.js` into `lib/diagram/graph.js`, which requires `layering` from `./layout`, `nodeSize` and `textW` from `./geometry`, and `THEMES`, `shape`, `edgePath`, `edgeSvg`, `wrap`, `idAttr`, `rangesAttr`, `anchored`, `badges`, `esc`, `n1` and `SANS` from `./svg`.
`svg.js` drops its `layout` require and exports those helpers beside `renderBoard` and `THEMES`; `lib/diagram/index.js` takes `renderGraph` from `./graph`.
`svg.js` must not require `graph.js` (no cycle).
Verified in the prototype: every kind of every example renders identically to `main`.

### The build (FR-001 to FR-003, FR-012)

`bundle(entry, global, externals, share)` gains a fourth argument, a list of files to publish: the wrapper adds `window.<global>.modules = { 'lib/model.js': __r(i), ... }` keyed by path relative to `products/eventline`.
It returns `{ code, bundled, external }`: the paths it read from disk and the paths an externals entry replaced; existing callers read `.code`.
Main bundle: entry `lib/index.js`, externals `system.js`, `graph.js`, `export.js` -> stub source (data-model.md "Stub"), `share` the six shared modules.
`site/format.js`: unchanged mapping (`parser.js`, `comments.js` -> `window.eventline`).
Split file: entry `scripts/diagrams-entry.js`, global `eventlineDiagrams`, externals the six shared modules -> `module.exports = window.eventline.modules['lib/...'];`, its own banner.
The global `STUBS` map (the extensions stub) is untouched and applies to every bundle as today.
`build-site.js` exports `bundle` and its maps for the module-list test without running `main()` (`if (require.main === module) main()`), and the terser require moves into `main()` so importing it needs no terser.
The build fails when a `share` path was never bundled, so a stale shared list cannot ship a split file that reads `undefined`.
Its header comment gains a `site/diagrams.js` line.
`scripts/build-pages.js` copies the whole of `products/eventline/site/`, so the Pages deploy and the disclosure scan in `ci.yml` pick up `site/diagrams.js` with no change.

### Page code (FR-005 to FR-009)

One loader, `loadDiagrams(base, retry)`, in `site/playground.js`, exposed on `window.EventlinePlayground` for tests:
state `idle | loading | loaded | failed`; `loaded` when `window.eventlineDiagrams` is set, and an `onload` that leaves it unset counts as `failed`, so a wrong file can never cause endless redraws; `loading` returns the one shared promise; `failed` adds a new script only when `retry` is true, else resolves `false` at once.
`drawBoard(fromEdit)` takes one boolean; `setText`'s timer passes `fromUser`; every other caller passes nothing.
In `drawBoard`, `render()` and `check()` are caught apart: `NOT_LOADED` from `render()` shows `Loading the diagram…` in the board area and calls `loadDiagrams(base, !fromEdit)`; on `true` it calls `drawBoard()` again, which draws the state current at that moment; on `false` it shows the failure text.
One pending-redraw flag per playground: while it is set, a further `NOT_LOADED` shows the loading text but adds no second redraw, so edits during a slow load give one redraw when the file arrives.
`NOT_LOADED` from `check()` paints one findings line, then the real findings or the skip text after the load.
Any other error keeps today's handling.
`drawStatic` calls `loadDiagrams(base, true)` on `NOT_LOADED` and retries once; `findings()` calls `loadDiagrams('../', true)`.
The SVG download shows `Loading the diagram…` in the status line, calls `loadDiagrams(base, true)`, and downloads once the file arrives, or shows the failure text.
`showReview` awaits `findings()` before building its screen.

### Tests first

1. `test/site.test.js`: budgets 62,000 and 8,500; main alone draws the board without links for every example and throws `NOT_LOADED` for every other kind, for links on, and for Mermaid and DOT; after loading the split file, equivalence over the examples and `test/fixtures/links-flow.dsl` (every kind, three formats, links on and off, same error codes, `check()` in every profile); module lists from `bundle()`.
2. `test/playground.test.js`, all in `node:vm` with fake DOM objects (a fake `document.head.append` that records scripts and lets the test fire `onload` or `onerror`), no timers:
   - the loader: one script for two concurrent calls; none when `window.eventlineDiagrams` exists; none after a failure with `retry` false, one with `retry` true; an `onload` that does not set the global counts as a failure and causes no redraw loop;
   - `drawBoard` on a mounted playground over fake elements: no script requested for the board without links; `Loading the diagram…` then the diagram for a non-board tab; the failure text in the board area; one `Loading link checks…` findings line, then the findings or `Couldn't load the diagram file; link checks skipped.`; several edits during a slow load give one redraw; `setText`'s edit path passes `fromEdit`, so an edit after a failure requests nothing and a tab click does;
   - the SVG download waits for the load and then downloads;
   - `drawStatic` waits for the load and draws, and resolves false on a failed load;
   - `findings()` in `site/app/practice-ui.js` is async, calls `loadDiagrams('../', true)`, and `showReview` awaits it (a source check plus a vm run of `findings`);
   - the app page's script tags unchanged (the split file is never a tag).
3. `test/flows.test.js`: its bundle test stays on the board and still passes.

### Docs and budget text

`PERFORMANCE-STANDARDS.md` (Bundle budget, measurements rows for both files), `docs/ARCHITECTURE.md` (the site section), constitution Principle IV and its sync report, `scripts/bench.js` output.
After the docs change, run docs-steward in maintain mode to refresh `.documentation/project.json`, and set its `root` back to `"."` before committing.

### Bench

`node scripts/bench.js` on `main` and on the branch, alternating, both tables in the PR; the move must leave every cell within noise.

### Demo

`scratchpad/demo-196/plan.json`, 4 to 6 steps, including a playwright run of the built site that records requests: none for `diagrams.js` on the board, one on the first non-board tab, each tab drawing, and a blocked load showing the error in place.

## Complexity Tracking

None: the split reuses the format bundle's externals map; the only new mechanism is publishing modules by path, which the split needs to avoid a second copy of the shared code.
