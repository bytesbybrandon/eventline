# Implementation Plan: The Model aspect, first slice: projects menu and model editor

**Branch**: `feat/productline-model-aspect` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

## Summary

Three parts in `products/productline/app`, on spec 071's shell:
the kept logic through one Vite alias and one adapter file,
a projects menu passed into the header,
and a React model editor that replaces the text box.
One store change in `products/productline` makes `duplicate` keep `project`.
[research.md](research.md) holds each decision; this file holds only what to build where.

## Technical Context

**Language/Version**: TypeScript and TSX (React 19, Vite 8) in the app; JavaScript (ES modules) in `products/productline/src`; Node 22.24 in CI.
**Primary Dependencies**: `eventline-axi` 1.30.0 tarball (`./parser`, `./format`); eventline's `site/app/complete.js` and `editing.js` and `lib/comments.js` through the alias; archline's existing Radix components.
**Storage**: `localStorage` through spec 069's store only.
**Testing**: Playwright (`e2e-productline`, `e2e`), `node --test` for pure modules (R6), axe through `@axe-core/playwright`.
**Target Platform**: browsers; CI's pinned Playwright image for timings and pixels.
**Project Type**: web app inside a monorepo.
**Performance Goals**: SC-002 50 ms key to paint, SC-003 300 ms to status, both at 30 kB.
**Constraints**: productline `/` under 285 kB compressed JavaScript; archline's build and `/app` unchanged; nothing under `products/eventline/site/` changes.
**Scale**: models up to about 30 kB; projects in one origin's storage.

## Constitution Check

| Principle | Gate | Before | After design |
|---|---|---|---|
| I. Pure library core | No change to `lib/` | Pass | Pass: the app only imports `lib/comments.js` |
| II. The model is the only truth | No diagram in this slice | Pass | Pass |
| III. One implementation | The app uses eventline's parser, formatter, completion and editing logic, not copies | Pass | Pass: alias for the kept files, the package for the parser and formatter; the highlighter is a port of page code, checked against the original (R3) |
| IV. Performance | Bundles in `bundle-limits.json` unchanged; editor budgets measured | Pass | Pass: no eventline bundle changes; SC-002 and SC-003 measured in CI |
| V. Generated docs | No docs change | Pass | Pass |
| VI. Verified, public | `npm test`, app checks, disclosure check | Pass | Pass |

## Project Structure

### Documentation (this feature)

```text
specs/074-productline-model-aspect/
├── spec.md, parity.md, plan.md, research.md, data-model.md, quickstart.md
├── checklists/requirements.md
└── tasks.md            (next state)
```

### Source Code (repository root)

```text
products/productline/
├── src/project/store.js                      duplicate keeps project (FR-015, FR-019)
└── test/contract.test.js, store.test.js      the new duplicate rule

products/productline/app/
├── package.json                              eventline-axi 1.30.0 tarball; "test": node --test test/
├── vite.config.ts                            alias, optimizeDeps.include, FORBIDDEN.archline entries
├── eslint.config.js                          keptOnly patterns rule
├── src/lib/eventline-app.ts                  the adapter: suggest, namesFrom, editing helps, blockComments, format
├── src/lib/model/parse-cache.ts              two-entry parse cache (FR-053)
├── src/lib/model/highlight.ts                hlLine and paint, ported from playground.js
├── src/lib/model/status.ts                   status line text and error line from a parse result
├── src/hooks/use-project.ts                  cached parse, savedState, rename, duplicate, remove, restore, practice rows
├── src/components/model/ModelEditor.tsx      textarea, mirror, marks, bracket outline, keys
├── src/components/model/CompletionList.tsx   the listbox
├── src/components/model/StatusLine.tsx       status line and Format
├── src/components/productline/ProjectsMenu.tsx   menu, rows, rename and delete dialogs, undo toast
├── src/components/productline/ProjectBar.tsx     menu, name, saved state (FR-008, FR-017)
├── src/components/productline/ModelPanel.tsx     editor in place of the text box; list removed
├── src/components/archline/Workspace.tsx     projectBar prop, passed on
├── src/components/archline/AppHeader.tsx     projectBar after the Logo link; badge left out when given
├── src/pages/Project.tsx                     ProjectBar in the Model-alone header; document title
├── test/highlight.test.ts, parse-cache.test.ts, status.test.ts
└── e2e-productline/                          new specs, fixtures/model-30k.dsl, changed 071 specs (FR-062)
```

**Structure Decision**: new Model code sits in `src/components/model/` and `src/lib/model/`, both added to `FORBIDDEN.archline`, with `src/lib/eventline-app.ts`, `ProjectsMenu.tsx`, `ProjectBar.tsx` and the kept files' real path.

## Complexity estimates (new or changed functions)

Counted by hand from the design; measured after the build where `node --test` coverage reaches them.

| Function | File | CC estimate | Target |
|---|---|---|---|
| `createParseCache` and its `parse` | `lib/model/parse-cache.ts` | 4 | <= 10 |
| `hlLine` (port) | `lib/model/highlight.ts` | 10 | <= 12 |
| `paint` (port) | `lib/model/highlight.ts` | 2 | <= 12 |
| `statusOf` | `lib/model/status.ts` | 4 | <= 10 |
| `helpFor` (Enter, Tab, Backspace, brackets) | `ModelEditor.tsx` | 7 | <= 15 |
| `listKey` (keys while the list is open) | `ModelEditor.tsx` | 7 | <= 15 |
| `onKeyDown` (composition, Ctrl+Space, Esc then Tab, dispatch) | `ModelEditor.tsx` | 8 | <= 15 |
| `openList`, `accept`, `applyEdit` | `ModelEditor.tsx` | 4, 1, 3 | <= 15 |
| `placeList`, `paintMatch`, `measureAt` | `ModelEditor.tsx` | 2, 4, 1 | <= 15 |
| `savedState` | `use-project.ts` | 6 | <= 10 |
| `rename`, `duplicate`, `remove`, `restore` | `use-project.ts` | 4, 2, 4, 3 | <= 10 |
| `ProjectsMenu`, `ProjectRow` | `ProjectsMenu.tsx` | 5, 4 | <= 15 |
| `AppHeader` change | `AppHeader.tsx` | +2 | unchanged target |
| store `duplicate` | `src/project/store.js` | 3 | <= 12 (P1) |

The old `onKey` measured CC 22; it is split into `onKeyDown`, `listKey` and `helpFor`.

## Route weight

Measured with a scratch Vite 8 build on 2026-12-25, gzip of minified output:
the kept files with `keywords.js` and `comments.js` 4.98 kB; the formatter on top of the parser 1.61 kB.
Estimated for the components, highlighter and cache: 4 to 6 kB.
Expected productline `/`: about 266 kB (range 261 to 268) of 285 kB, from 254.60 kB today.
archline's routes: unchanged, 160.14, 173.45 and 260.25 kB, held by the module graph check.

## Risks

1. `document.execCommand('insertText')` keeps one browser undo step per help, as eventline does; it is deprecated but works in Chromium, which the suites run; a React-controlled textarea receives its `input` event as typing (R4). If a browser drops it, the fallback sets the value and loses that undo step, and the e2e for FR-023 catches it in Chromium only.
2. The dev server's prebundle of the kept files is cached; a change to them under `site/app/` needs a dev restart with `--force` (R1). The build is unaffected.
3. The header at 320 px holds the panel button, logo, menu, name, saved state and undo (FR-054); the name truncates and the saved state may need a shorter visible word with the full words for assistive technology, which still meets "in words".
4. The mirror repaints the whole text on each key, as eventline's does; at 30 kB this is the SC-002 risk, measured in CI; the fallback is repainting only the changed lines.
5. Moving the pin rewrites part of the root lockfile; `npm ci` in CI checks it (R7).
6. The duplicate change edits spec 069's store contract and one contract test (FR-019); eventline's own duplicate is untouched.

## Complexity Tracking

| Accepted cost | Why | Simpler alternative rejected |
|---|---|---|
| A path alias into eventline's folder | Owner decision; changes no eventline file | A workspace package or a copy (spec question 2) |
| A ported highlighter beside `playground.js` | `playground.js` exports nothing and the homepage keeps it | Extracting it changes the homepage's scripts |
