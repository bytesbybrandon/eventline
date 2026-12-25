# Implementation Plan: a live frontline page in the app

**Branch**: `feat/frontline-web` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/075-frontline-web/spec.md`, revised after the owner's correction and drafted with this plan for one review, as the lean run asks.
The team lead approved the architecture at `242bdc4` with Q1 A (the 285 kB ceiling); the page then follows frontline's design mock (`origin/chore/dev-all-products` at `243b26f`), approved with it.

## Summary

Move the CLI's row building into `frontline-axi`'s `src/rows.js` and export it.
Add a third mode, `frontline`, to the app's Vite config, with its own entry (no archline engine), route table, page and adapter.
The page is the real version of the mock's app: device-sized screens drawn from the engine's screen data at the mock's wire level, states, the `size` parameter, full screen and the coverage panel, styled from the mock's CSS.
Extend the module-graph check both ways, add the route to the weight check, add a small Playwright suite, and wire the build into `pages.json`, `build-pages.js`, the dev server and the products page.
One pull request, test-first.

## Technical Context

**Language/Version**: TypeScript and React 19 in `products/productline/app`; JavaScript ES modules in `products/frontline`; CommonJS in the root `scripts/`; Node 22 or later (the CI test job pins 22.24.0, which strips types, so `node --test` can load `src/lib/frontline.ts`).

**Primary Dependencies**: `frontline-axi` 0.1.0 (workspace, newly listed by the app), `eventline-axi` 1.29.0 (the app's existing pin), Vite 8, React and `react-router-dom` as the app has them; nothing new from npm, and no `components/ui` part.

**Storage**: none; the page keeps nothing between visits.

**Testing**: `node --test` in `products/frontline` (unchanged goldens and CLI tests, plus a rows test) and in the app (new `test/frontline.test.js`); Playwright `e2e-frontline/`; root `test/build-pages.test.js`; the app's lint, typecheck, build with the module-graph check and route weights; `scripts/a11y.js` on a staged tree.

**Target Platform**: current browsers; GitHub Pages.

**Project Type**: a third build of the existing React app.

**Performance Goals**: the engine runs on each example in well under 100 ms; the run waits 300 ms after typing; the `/` route stays under its ceiling (200.73 kB measured in the prototype).

**Constraints**: no engine function in `products/frontline/src/` changes; no file of spec 074's list is touched (spec "Merge points"); archline's `/app` and its pixel references stay unchanged; Pages paths only in `pages.json`; docs one sentence per line, no em dashes; the lockfile diff is only the app's new `frontline-axi` dependency; no file mode change; no version bump.

**Scale/Scope**: about 60 lines moved to `src/rows.js`, 50 lines of adapter, 300 of page and components, 450 of CSS copied from the mock, 30 of config, 150 of tests and e2e, small edits to five root files and two READMEs.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `src/rows.js` is pure; the purity test covers it; the app reaches the engine through one adapter | pass |
| II. The Model Is the Only Source of Truth | the page shows only what `frontline()` returns, through the CLI's own rows | pass |
| III. One Implementation | one engine and one copy of the rows for the CLI and the page; parity runs the adapter itself | pass |
| IV. Performance | the route is in `check-route-weights.mjs`; no eventline bundle changes | pass |
| V. Generated docs | README edits through docs-steward maintain, plan hash to the team lead | pass |
| VI. Verified changes | the tests, the three e2e suites, the module-graph check and its leak experiment, a11y | pass |

## Project Structure

### Documentation (this feature)

```text
specs/075-frontline-web/
  spec.md  plan.md  research.md  data-model.md  quickstart.md  tasks.md
```

### Source Code (repository root)

```text
pages.json                               + "frontline"
pages/index.html                         + the frontline entry
scripts/build-pages.js                   + dist-frontline in layout()
scripts/dev.mjs                          frontline mode at its address; mocks at <site>frontline-mocks/
test/build-pages.test.js                 layout, refusals, products page entries
.github/workflows/ci.yml                 + npm run e2e:frontline in the archline app job
products/frontline/
  src/rows.js                            countsOf, screenRows, findingRows (moved)
  src/index.js                           + export of the three
  bin/cli.mjs                            imports them
  test/rows.test.js                      the rows on billing.dsl equal the CLI's TOON tables
products/productline/app/
  package.json                           + frontline-axi, + e2e:frontline, + test, build runs the third mode
  vite.config.ts                         frontline mode, entry swap, FORBIDDEN both ways
  eslint.config.js                       frontline-axi only in src/lib/frontline.ts
  src/routes.ts                          + FRONTLINE_ROUTES
  src/frontline-main.tsx                 App without EngineContext
  src/route-tables/frontline.tsx         / and the not-found route
  src/route-tables/same-export.ts        + the frontline table's export
  src/lib/frontline.ts                   the adapter: runFrontline(text)
  src/pages/Frontline.tsx                the page: state, address, layout
  src/components/frontline/Screen.tsx    one screen at the wire level, from the engine's screen data
  src/components/frontline/Board.tsx     the thumbnails or one screen at its device's size, full screen
  src/components/frontline/Coverage.tsx  the coverage panel, findings and elements with no screen
  src/lib/frontline-view.ts              pure helpers: states of a screen, gaps per screen, the address (tested by node)
  src/styles/frontline.css               front.css, app.css and gen.css's wire level, from the mock
  src/examples/frontline/*.dsl           copies of three fixtures
  src/types/frontline.d.ts               types of frontline-axi's exports
  scripts/check-route-weights.mjs        + the frontline build
  test/frontline.test.js                 parity (FR-013)
  e2e/serve.mjs                          + dist-frontline at its address
  playwright.frontline.config.ts, e2e-frontline/frontline.spec.ts
products/frontline/README.md, README.md  docs-steward
package-lock.json                        the app's new dependency only
```

## Design

**Rows**.
`countsOf(r)`, `screenRows(r)` returning `{ screens, copy, noScreen }`, and `findingRows(r)` move from `bin/cli.mjs` with their bodies unchanged, with the `isError`, `lineOf` and `shown` helpers they use.
`bin/cli.mjs`'s `screens` keeps only the formatting.

**Adapter (`src/lib/frontline.ts`)**.
It imports `frontline`, `countsOf`, `screenRows` and `findingRows` from `frontline-axi` and `eventline-axi`'s default export for `parse` and `check`.
`runFrontline(text)` returns `{ ok: true, counts, screens, copy, noScreen, findings, html }`, or `{ ok: false, message }` with `parse failed: model.dsl:<line>: <message>` when the error has a numeric `line`, and `frontline hit an unexpected error: <message>` otherwise.
It uses only type-strippable TypeScript and no `@/` import, so `node --test` loads it directly.

**Entry**.
A `transformIndexHtml` hook with `order: "pre"`, in frontline mode only, replaces `/src/main.tsx` with `/src/frontline-main.tsx` in `index.html` (the prototype showed the entry chunk fall from 124.87 kB to 84.06 kB).
`frontline-main.tsx` renders `<ErrorBoundary><App /></ErrorBoundary>` with the same `reportError` hooks as `main.tsx`.

**Page**.
State: the text, the last good result, and `ui` (`model`, `screen`, `state`, `size`, `full`), read from and written to the address with `history.replaceState`, as the mock's `draw()` does.
`useEffect` reruns `runFrontline` 300 ms after the text changes; an `ok: false` result sets the status line, keeps the last good result and says it is from an earlier version.
The examples are `?raw` imports.
`frontline-view.ts` holds what the mock's `render.js` works out, from engine data instead of the hand-written `models.js`: `statesOf(screen)` (Normal, each refusal, Empty for each list part, Catching up for each async part, each with its red mark), `gapsOn(result, screen)`, and `readAddress` and `writeAddress`.
`Screen` draws `.gen.gen--wire`: the nav, the title, then per part a form, a detail or a table, the chosen state's text or red film, the part's `gaps` as red film, and the `is-pending` outline and tag on a suggested screen.
`Board` draws the thumbnails (`inert`) or one screen in `.one.guides` and sets `--w`, `--h`, `--s` and `--thumb` from a `ResizeObserver`, as the mock's `fit()` does; full screen calls `requestFullscreen` and leaves on Esc or `fullscreenchange`.
`Coverage` draws the heading, one red cell per gap and the items, which open their screen and state; then eventline's findings and the elements with no screen.
The Wireframe page tab shows `html` in `<iframe sandbox="" srcDoc>` on the board.

**Module graph**.
`FORBIDDEN.frontline` and the new entries in the other two lists, as FR-007 lists.
The leak experiment imports `@/lib/frontline` from `src/route-tables/productline.tsx`, and `@/lib/engine` from `src/route-tables/frontline.tsx`, builds, sees each fail, and reverts.

**Parity (`test/frontline.test.js`)**.
It resolves `frontline-axi` by name and builds a `createRequire` at its entry, which yields the CLI's `eventline-axi`.
For each fixture under `frontline-axi`'s folder, it compares `runFrontline(text)` with `frontline(text, { parse, check, file: 'model.dsl' })` and the three row functions.
For `billing.dsl` it also runs the `frontline-axi` binary for `-f json` counts and `draw -o`.
It reads files and resolves packages by name only, so `test/product-boundaries.test.js` passes.

## Requirement to test map

| Requirement | Test |
|---|---|
| FR-001, FR-002 | frontline's CLI goldens and `test/cli.test.js` unchanged; `test/rows.test.js`; the purity test |
| FR-003, FR-004, FR-007 | the app build (module-graph check) and the leak experiment |
| FR-005 | lint; `check-engine-rule.mjs` gains a `frontline-axi` sample |
| FR-006 | `npm ci` in CI |
| FR-008 to FR-011, FR-013 to FR-015 | `e2e-frontline/frontline.spec.ts` (with axe); `test/frontline.test.js` for `frontline-view.ts`; lint href rules; `test/pages-root.test.js` |
| FR-012, FR-016 | the app's `test/frontline.test.js` |
| FR-017 | `check-route-weights.mjs` in the build |
| FR-018, FR-019 | the three e2e suites |
| FR-020, FR-021 | `test/build-pages.test.js` |
| FR-022 | `npm run dev`, open both addresses |
| FR-023 | CI disclosure and accessibility jobs; local `scripts/a11y.js` |
| FR-024 | docs-steward maintain |

## Steps

1. Tests first: `products/frontline/test/rows.test.js`, the app's `test/frontline.test.js`, `test/build-pages.test.js` changes; they fail.
2. `src/rows.js` and the `bin/cli.mjs` import; frontline's tests and goldens pass.
3. The app: dependency (`npm install`, keep only its lockfile hunks, restore file modes), adapter, `frontline-view.ts`, types, route table, entry, examples, the CSS copied from the mock, the page and its three components; `node --test test/` passes.
4. `vite.config.ts`, `eslint.config.js`, `check-engine-rule.mjs`, `check-route-weights.mjs`, `serve.mjs`; build, lint, typecheck; the leak experiment.
5. `e2e-frontline/` and its config; `npm run e2e`, `e2e:productline`, `e2e:frontline` pass.
6. `pages.json`, `build-pages.js`, `dev.mjs`, `pages/index.html`, `ci.yml`; root `npm test`; a staged tree and `scripts/a11y.js`.
7. Docs through docs-steward maintain; send its plan hash to the team lead and wait.
8. `npm run measure` in `products/frontline`, merge `main`, open the pull request, watch CI.

## Cyclomatic complexity per new function

Estimates against frontline's CC 12 limit and the app's P2 target of 15; measured values go in the pull request.

| Function | File | CC (estimate) |
|---|---|---|
| `countsOf`, `screenRows`, `findingRows` (moved) | `products/frontline/src/rows.js` | 1, 3, 3, as in `bin/cli.mjs` |
| `runFrontline` | `src/lib/frontline.ts` | 3 |
| `Frontline` (page) and its effects | `src/pages/Frontline.tsx` | 6, 3 |
| `statesOf`, `gapsOn`, `readAddress`, `writeAddress` | `src/lib/frontline-view.ts` | 5, 4, 5, 4 |
| `Screen`, `Part`, `Form`, `Table` | `src/components/frontline/Screen.tsx` | 3, 4, 5, 3 |
| `Board` and its fit effect | `src/components/frontline/Board.tsx` | 6, 4 |
| `Coverage` | `src/components/frontline/Coverage.tsx` | 4 |
| `RouteTable` | `src/route-tables/frontline.tsx` | 1 |
| config function (changed) | `vite.config.ts` | 4 |
| `layout` (changed) | `scripts/build-pages.js` | 4; its folder callback 6, as today |

## Owner items (not done here)

- The docs-steward plan approval.

## Follow-ups

- Leave eventline's rule text out of the page chunk.
- Add spec 074's new modules to `FORBIDDEN.frontline` once both branches are in.
- The mock's landing page (the film peel) and playing a flow: the next slice.
- Fixes that write back, and line marks in the model pane, after spec 074's editor.

## Estimate

About 700 lines of code and tests and 450 lines of CSS copied from the mock; one pull request.

## Complexity Tracking

No violation to justify.
