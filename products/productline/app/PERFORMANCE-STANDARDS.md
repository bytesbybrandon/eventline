# productline app performance standards

> The page a person opens loads fast, and every key they type shows its effect before they look for it.

`products/productline/app` is one React app built three ways: archline's build, productline's build and, from spec 075, frontline's.
Stack: React 19, TypeScript and Vite 8, served as static files from GitHub Pages; no server; storage is the browser's `localStorage`.
The engines run in the page: archline's, the project store's and frontline's, each held to its own `PERFORMANCE-STANDARDS.md`.
This document covers what the app adds: what each route loads, how fast a key shows its effect, and how complex the app's own code may be.

## Route weights

The compressed JavaScript each route loads, counted by `scripts/check-route-weights.mjs` after the three builds in `npm run build`, which CI runs on every pull request.

| Build | Route | Kind | Ceiling | Measured 2026-12-25 |
|---|---|---|---|---|
| archline | `/` | public page | 200 kB | 160.14 kB |
| archline | `/docs/<slug>` | public page | 200 kB | 173.45 kB |
| archline | `/app` | tool page | 285 kB | 260.27 kB |
| productline | `/` | tool page | 285 kB | 271.85 kB |
| productline | completion, loaded after `/` with the drawing | chunk | 14 kB | 10.83 kB |
| productline | the drawing, loaded after `/` | chunk | 80 kB | 69.50 kB |
| frontline | `/` | public page | 200 kB | 186.14 kB |
| frontline | `/docs` | public page | 200 kB | 189.33 kB |
| frontline | `/app` | tool page | 285 kB | 211.48 kB |

A public page is one a visitor lands on; a tool page is one they work in.
frontline's `/` and `/docs` are public pages that also carry the engine, because they show what the engine finds.
The drawing is the pane beside the Model's text, the list of what the checks find, and eventline's engine; `/` works without it, and its limit is its own (spec 078 FR-004).
Completion is the editor's suggestions, their sentences and frontline's annotations.
productline fetches it soon after the page, together with the drawing, so the split saves nothing in total: the two add 80.3 kB to the 271.85 kB of `/`.
frontline's `/app` fetches completion when its editor first gets the focus, so its row leaves out those 10.83 kB.
A new build or route is added to `BUILDS` in that script with one of these two ceilings.
A pull request that changes a route's weight reports each route before and after.

## Interaction budgets

Each budget runs from the key event to the change on screen, measured with the page's own clock: `performance.mark` in the app and the marks read back in a Playwright spec, in CI's pinned Playwright image.
A budget is the pause before the work plus the work, written as both, so a longer pause cannot hide slower work.

| Build | From a key to | Pause | Work | Total | Checked by | Measured 2026-12-25 |
|---|---|---|---|---|---|---|
| archline, productline | the redrawn architecture diagram | 140 ms | < 160 ms | < 300 ms | `e2e-productline/follow.spec.ts` (spec 071 SC-001) | 146 to 155 ms on `billing.dsl` and `twitter-pure.dsl` |
| archline, productline | the second tab's text and diagram | 2 s store burst | < 500 ms | < 2.5 s | `e2e-productline/tabs.spec.ts` (spec 071) | not recorded |
| productline | the editor's text and highlighting | none | < 50 ms | < 50 ms | `e2e-productline/editor-timing.spec.ts` (spec 074 SC-002) | 2.4 to 23.1 ms on both models |
| productline | the status line and the error mark | 140 ms | < 160 ms | < 300 ms | `e2e-productline/editor-timing.spec.ts` (spec 074 SC-003) | 141.9 to 150.2 ms on both models |
| productline | the redrawn model | 140 ms | < 160 ms | < 300 ms | `e2e-productline/drawing-timing.spec.ts` (spec 078 SC-001) | 147.6 to 152.9 ms on `twitter-pure.dsl`, 183.0 to 233.3 ms on `model-30k.dsl` |
| productline | one context of a large model, from the press on its card | none | < 100 ms | < 100 ms | `e2e-productline/contexts.spec.ts` (spec 078 SC-003) | 10.4 to 25.9 ms on `model-large.dsl` |
| frontline | the report and the wireframe | 300 ms | < 200 ms | < 500 ms | `e2e-frontline/budget.spec.ts` (spec 075) | 303.5 to 321.2 ms on `twitter-ui.dsl` |
| frontline | the screens, after an action in the coverage panel | none | < 300 ms | < 300 ms | `e2e-frontline/budget.spec.ts` (spec 081 FR-027) | 69 to 137 ms on `tool-library.dsl` ten times over, 45 kB |
| frontline | the message on the landing page's screen | none | < 100 ms | < 100 ms | `e2e-frontline/landing.spec.ts` (spec 076 FR-020) | 13.8 to 26.4 ms on `tool-library.dsl` |

Each timing spec runs on the largest example, `twitter-pure.dsl`, except frontline's, which run on the models in their rows; productline's editor and drawing also run on `e2e-productline/fixtures/model-30k.dsl`, a model of 30 kB, with everything drawn, and opening a context on `model-large.dsl`, a model of 72 kB with 20 contexts.
Marks are named `pl:<what>`, set only in the build that needs them, as `pl:key`, `pl:drawn` and `pl:painted` are today.

## Code tiers

The app's TypeScript is held to a cyclomatic complexity limit per folder by ESLint's `complexity` rule in `eslint.config.js`, which `npm run lint` runs in CI.

| Tier | Folders | Max CC |
|---|---|---|
| P1 | `src/lib/`, `src/hooks/` | 12 |
| P2 | every other folder in `src/`: `components/`, `pages/`, `docs/`, `route-tables/` | 15 |

Logic that a view needs goes in `src/lib/` or a hook, under the tighter limit, so a component stays a render.
The hard ceiling is CC 30 everywhere, as in the other products.

Six files are over their folder's limit today, each held at its highest CC so it cannot grow: `Workspace.tsx` 27, `layout.ts` 22, `DiagramCanvas.tsx` 18, `use-canvas-gestures.ts` 18, `use-project.ts` 17 and `TracePanel.tsx` 16.
The rule applies per file, so any function in a listed file may reach that file's value; this is weaker than `measure.js`'s allow list, which names one function.
A change that splits a listed function lowers or removes its entry in the same pull request.

### Why ESLint and not `scripts/measure.js`

`scripts/measure.js` reads only `.js`, `.mjs` and `.cjs` files: run on this package's `src`, it measured seven `.mjs` and `.js` files under `e2e/` and `scripts/` and no `.ts` or `.tsx` function.
It also takes branch coverage from `npm test` under V8, while the app's components and hooks are tested only by Playwright specs against the built bundles, so it could give no CRAP for them.
Teaching it TypeScript would need the TypeScript parser in its `npx` ESLint run and a coverage source for the browser, while the app's ESLint already parses TypeScript.
So the app is checked for CC only, with no new dependency, and has no coverage or CRAP limit; its unit tests in `test/` cover the pure functions of `src/lib/` only.

## Before writing code

```
[ ] Which build and route does this change, and what does it add to that route's weight?
[ ] Does a key now do more work before the screen changes? Which budget row covers it?
[ ] Is the logic in src/lib/ or a hook, under CC 12, rather than in the component?
```

## After writing code

```
[ ] npm run build passes check-route-weights; the PR lists each changed route before and after
[ ] A new interaction has a pl: mark, a Playwright spec with its budget, and its measured times in the PR
[ ] npm run lint passes; an entry for a split function is lowered or removed
```

## Code review red flags

1. A route over its ceiling, or a change in weight the pull request does not report.
2. An engine call in a render, rather than in a hook after the pause.
3. A raised CC entry in `eslint.config.js`, or a new file added to the list.
4. A new interaction on a key with no mark and no budget.
