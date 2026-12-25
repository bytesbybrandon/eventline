# Implementation Plan: a live frontline page on the site

**Branch**: `feat/frontline-web` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/075-frontline-web/spec.md`, drafted with this plan for one review, as the lean run asks.
The plan assumes the recommended answers to Q1 (A) and Q2 (A); the other answers change only the steps marked below.

## Summary

Bundle `products/frontline/src/index.js` with frontline's own `eventline-axi` and kernel into `products/frontline/site/frontline.js` through Vite's library build, and commit it.
A plain static page beside it runs the engine on a textarea and fills the counts, four tables and a sandboxed wireframe iframe.
The CLI's row building moves unchanged into `src/rows.js`, so the page and the CLI print from one copy (Q1 A).
`pages.json`, `build-pages.js`, the dev server and the products page learn the `frontline` folder; eventline's bundle limits gain the new file.
One pull request, test-first.

## Technical Context

**Language/Version**: JavaScript ES modules in `products/frontline`; CommonJS in the root `scripts/`; Node 22 or later.

**Primary Dependencies**: none new. `vite` 8 (root dev dependency) builds the bundle; the bundle holds `eventline-axi` 1.29.0 and `@productline/kernel` 0.1.2 as `products/frontline` pins them.

**Storage**: none; the page keeps nothing between visits.

**Testing**: `node --test` in `products/frontline` (new `test/site.test.js`; the CLI goldens and `test/cli.test.js` unchanged), root `test/build-pages.test.js` updated, `products/eventline/test/site.test.js` one line, `npm run measure` in `products/frontline`, `node scripts/a11y.js` on a locally staged tree, and a browser check with Playwright from the root dev dependencies.

**Target Platform**: current browsers; GitHub Pages.

**Project Type**: a static page and its committed bundle, like eventline's playground.

**Performance Goals**: the engine runs on every fixture in well under 100 ms in the browser; the run is debounced 300 ms after typing. The bundle's gzip size stays under 82,000 bytes.

**Constraints**: `src/` engine functions unchanged (only the moved row code is new there); `src/` imports no `node:` module and no `eventline-axi` (the existing purity test); no eventline bundle changes; Pages paths only in `pages.json`; docs one sentence per line, no em dashes; no lockfile change and no file mode change; no version bump.

**Scale/Scope**: about 40 lines of `src/rows.js` (moved), 120 of page script, 60 of HTML and CSS, 40 of build script, 80 of tests, small edits to four root files and two READMEs.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `src/rows.js` is pure and imports nothing; the purity test covers it | pass |
| II. The Model Is the Only Source of Truth | the page shows only what `frontline()` returns, through the CLI's own row code | pass |
| III. One Implementation | one engine and one copy of the row code for the CLI and the page; the parity test runs the committed bundle | pass |
| IV. Performance | the new bundle has a gzip limit in the CI size table; no eventline bundle grows | pass |
| V. Generated docs | README edits go through docs-steward in maintain mode, with its plan hash sent to the team lead | pass |
| VI. Verified changes | root `npm test`, frontline `npm run measure`, the parity test, a11y on a staged tree, a browser run | pass |

## Project Structure

### Documentation (this feature)

```text
specs/075-frontline-web/
  spec.md
  plan.md
  research.md
  data-model.md
  quickstart.md
  tasks.md
```

### Source Code (repository root)

```text
pages.json                          + "frontline"
pages/index.html                    + the frontline entry
scripts/build-pages.js              + the frontline folder in layout()
scripts/dev.mjs                     frontline page at its address; mocks at <site>frontline-mocks/
test/build-pages.test.js            layout, refusals, products page entries
products/eventline/bundle-limits.json   + ../frontline/site/frontline.js
products/eventline/test/site.test.js    its own-bundles test reads only site/ keys
products/frontline/
  src/rows.js                       countsOf, screenRows, findingRows, moved from bin/cli.mjs (Q1 A)
  bin/cli.mjs                       imports them from src/rows.js
  scripts/build-site.mjs            builds site/frontline.js, copies the examples
  scripts/page.js                   the bundle entry: window.frontlinePage.run(text) and the page wiring
  site/index.html                   the page
  site/frontline.js                 built, committed
  site/examples/*.dsl               copied, committed
  test/site.test.js                 parity and stale check (FR-004)
  package.json                      measure paths + scripts as P2; a "build:site" script
  README.md, ../../README.md        docs-steward
```

## Design

**Bundle entry (`scripts/page.js`)**.
It imports `frontline` and the rows from `src/`, and `parse` and `check` from `eventline-axi` by package name (the boundary test allows only that).
`run(text, file = 'model.dsl')` returns `{ ok: true, counts, screens, copy, noScreen, findings, html }` or `{ ok: false, message }`, with the CLI's messages for a parse error and an unexpected error.
It sets `window.frontlinePage = { run }` and, only when `document` exists, wires the page, so `node:vm` can run the bundle with a bare `window`.

**Page wiring**.
One `render(result)` fills the counts list and the four `<tbody>`s with `textContent` and sets `iframe.srcdoc`; on `ok: false` it only sets the status line and marks the old results with a class and a sentence.
The example `<select>` fetches `examples/<name>.dsl`; input reruns after 300 ms.
Each wiring function stays at CC 4 or under, so it meets P2's CRAP limit of 25 even where node tests cannot reach it (CRAP of CC 4 at 0% coverage is 20).

**Build (`scripts/build-site.mjs`)**.
`vite.build({ configFile: false, build: { lib: { entry: scripts/page.js, formats: ['iife'], name, fileName: () => 'frontline.js' }, outDir: site, emptyOutDir: false, minify: true } })`, a banner line naming the script, then a copy of the three fixtures to `site/examples/`.

**Parity (`test/site.test.js`)**.
For each fixture: `runCommand(['screens', p])` and `runCommand(['check', p])` from `bin/cli.mjs` against the bundle's rows printed through `bin/output.mjs`'s `Formatter` with the same columns, `countsOf(open(p))` against the bundle's counts, and `open(p).html` against the bundle's `html`, with the fixture's base name as the file on both sides.
Plus: the parse error text for a broken model matches the CLI's stderr message.

**Pages**.
`layout()` gains `frontline` with the same folder check and a distinct-folder check against the three others, and returns `['products/frontline/site', <frontline folder>]`.

## Requirement to test map

| Requirement | Test |
|---|---|
| FR-001, FR-002, FR-004 | `products/frontline/test/site.test.js` parity on six fixtures; banner line names the build script |
| FR-003 | the CLI's goldens and `test/cli.test.js` unchanged and passing after the move |
| FR-005, FR-009, FR-010 | `test/site.test.js` reads `index.html`: labelled textarea and select, `role="status"`, `th scope="col"`, `iframe sandbox=""` with a title, no root path; the page script sets no `innerHTML`; a11y |
| FR-006 | `test/site.test.js`: `site/examples/` equals the three fixtures byte for byte |
| FR-007 | browser check (demo plan) |
| FR-011 | `test/build-pages.test.js` layout and refusals |
| FR-012 | `test/build-pages.test.js` products page entries |
| FR-013 | run `npm run dev` and open both addresses |
| FR-014 | `products/eventline/test/site.test.js` limits test; `bundle-sizes.js` locally |
| FR-015 | CI disclosure guard and accessibility jobs; local a11y |
| FR-016 | docs-steward maintain |

## Steps

1. Tests first: `test/site.test.js` (fails: no bundle), `test/build-pages.test.js` changes (fail).
2. Move the row code to `src/rows.js` (Q1 A); CLI tests and goldens pass unchanged. Under Q1 B, write the rows in `scripts/page.js` instead and skip this step.
3. `scripts/page.js`, `scripts/build-site.mjs`, `site/index.html`; build; parity passes.
4. `pages.json`, `build-pages.js`, `dev.mjs`, `pages/index.html`; root tests pass.
5. Bundle limit and eventline's test line; `node products/eventline/scripts/bundle-sizes.js`.
6. Stage a Pages tree with `build-pages.js` (with stand-ins for the docs and app builds if they are absent), run `scripts/a11y.js`, and drive the page with Playwright: each example, a parse error, a wireframe link.
7. Docs through docs-steward maintain; send its plan hash to the team lead and wait.
8. `npm test`, `npm run measure` in `products/frontline`, merge `main`, open the pull request, watch CI.

## Cyclomatic complexity per new function

Estimates against frontline's CC 12 limit; measured values go in the pull request.

| Function | File | CC (estimate) |
|---|---|---|
| `countsOf`, `screenRows`, `findingRows` (moved) | `src/rows.js` | 3, 3, 6, as in `bin/cli.mjs` |
| `run` | `scripts/page.js` | 4 |
| `render`, `fill`, `start`, `pick` | `scripts/page.js` | 4 or under each |
| `main` | `scripts/build-site.mjs` | 2 |
| `layout` (changed) | `scripts/build-pages.js` | its folder callback 6, as today; `layout` itself 3 |

## Owner items (not done here)

- The docs-steward plan approval.

## Follow-ups

- Leave the rule text out of the frontline bundle, as eventline's does, if its size matters.
- frontline's own branding on the page.

## Estimate

About 350 lines in all, most of it the page and its test; one pull request.

## Complexity Tracking

No violation to justify.
