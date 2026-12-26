# Implementation Plan: The Model aspect, second slice: diagrams, large models and checks

**Branch**: `feat/productline-model-diagrams` (PR A) | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

## Summary

PR A puts eventline's drawing beside the text in `products/productline/app`.
The engine and the drawing pane load in one chunk after the page.
Decisions are pure functions in `src/lib/model/`, the engine stays behind `src/lib/eventline-app.ts`, one hook holds the view, and the components render.
PR B and PR C have their own parts after PR A's; PR D is outlined at the end and gets its own detail when it starts.
[research.md](research.md) holds the measurements and the choices; [parity.md](parity.md) holds the mock-to-page table and the differences from slice 1.

## Technical Context

**Language/Version**: TypeScript and TSX (React 19, Vite 8); Node 22.24 in CI.
**Primary Dependencies**: `eventline-axi` 1.30.0, already pinned; no new dependency.
**Storage**: four display choices in `localStorage` under `productline.v1.ui.*`; no change to projects.
**Testing**: `node --test` for the pure functions; Playwright and axe in `e2e-productline`, on its own ports 4233 and 4234.
**Performance Goals**: SC-001 300 ms from key to drawing; spec 074's two budgets unchanged.
**Constraints**: `/` under 285 kB; archline's and frontline's builds byte-identical; CC 12 in `src/lib` and `src/hooks`, 15 in components, no raised entry.
**Scale**: 30 kB models with everything drawn; 72 kB and 20 contexts in PR B.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure library core | No change to the engine | Pass |
| II. The model is the only truth | The drawing is the engine's output; the page adds only selection, tracing and zoom | Pass |
| III. One implementation | `render`, `contexts`, `contextOf` and `check` from the package; the page code of `playground.js` is ported, because it exports none of it and retires with eventline's app | Pass, with the port listed under Complexity Tracking |
| IV. Performance | A new budget row with a mark and a spec; a limit for the new chunk | Pass |
| V. Generated docs | `PERFORMANCE-STANDARDS.md` changes through docs-steward in maintain mode, plan hash first | Pass |
| VI. Verified, public | `npm test`, the app's checks, the disclosure check | Pass |

## Measured weights

`check-route-weights.mjs` on `d76ab0d` with scratch stubs, 2026-12-25; today's row is the same on `9b7a072`, the main this branch now holds.

| Build | productline `/` | Loaded after it |
|---|---|---|
| Today | 265.93 kB | none |
| Engine in the main script | 326.86 kB, over the 285 kB ceiling | none |
| Engine in its own chunk | 266.88 kB | 60.80 kB |
| Engine and all of `playground.js`, an upper bound for the pane's code | 266.88 kB | 71.07 kB |

Expected for PR A: `/` about 269 kB with the two-pane page, the switch and the view's state; the chunk 65 to 70 kB.
PR B and PR C are expected to add 2 to 4 kB each, most of it to the chunk, so it ends between 69 and 78 kB.
Decision: load it lazily (spec D1), with the chunk's own limit of 80 kB for all three.

## Project Structure (PR A)

```text
products/productline/app/
├── src/lib/eventline-app.ts                 + loadEngine(): one dynamic import of eventline-axi, kept; safe to retry
├── src/lib/model/board-view.ts              which diagrams a model has, the engine's options, the download's name
├── src/lib/model/board-lines.ts             lines of a box, box at the caret, lines followed while the text is behind, the box after a rename
├── src/lib/model/board-trace.ts             boxes and arrows by element, what is lit, the trace line's words
├── src/lib/model/board-zoom.ts              scale for a mode, the scroll that keeps a point still, the wheel's axis
├── src/lib/model/starter.ts                 eventline's starter model, and which draft a page without a project opens
├── src/lib/preferences.ts                   + "looseEnds", "lightBoard", "split", "textHidden" (types only, so no other build changes)
├── src/hooks/use-model-view.ts              the view choices, the engine's load state, the selection between text and drawing
├── src/lib/model/side.ts                    the project and side in an address, and which side to show
├── src/hooks/use-project.ts                 the starter draft on a first visit; the side read from and written to the address
├── src/components/model/ModelPage.tsx       two panes, the edge, Hide text, the drawing pane loaded lazily
├── src/components/model/ModelBoard.tsx      lazy: tabs, tools, the drawing, the trace line, notices
├── src/components/model/BoardCanvas.tsx     lazy: the SVG, tracing, zoom, drag and keys on one element
├── src/components/model/ModelEditor.tsx     marked lines and name, the caret reported, reveal
├── src/components/model/*.css               all new styles
├── src/components/productline/SideSwitch.tsx   Model and Architecture
├── src/pages/Project.tsx                    which side is shown; ModelPage in place of the 48rem column
├── eslint.config.js, scripts/check-engine-rule.mjs   the dynamic import rule and its samples
├── vite.config.ts                           use-model-view.ts in FORBIDDEN.archline and FORBIDDEN.frontline
├── scripts/check-route-weights.mjs          the drawing's chunk and its limit
├── PERFORMANCE-STANDARDS.md                 the chunk's row and the drawing's budget row
└── test/board-*.test.ts, starter.test.ts; e2e-productline/drawing*.spec.ts, layout.spec.ts
scripts/app-suites.js                        use-model-view.ts under productline
```

`src/lib/model/` and `src/components/model/` are already kept out of the other two builds and already run only productline's suite, so only the hook needs new entries.
Tailwind reads all of `src/`, so a class no other file uses would change archline's and frontline's styles: new styles go in the `.css` files beside the components, and a hash of every file in `dist` and `dist-frontline`, before and after, proves FR-005.

## How it works

1. `use-project` already parses once per pause and keeps the last model that parsed in the open project (`names`) and the status; `ModelPage` passes both on, so the last good drawing needs no new state and cannot come from another project.
2. `board-view.ts` turns the model and the view choices into the engine's arguments: diagram, theme, `showUnused`, and later context, links and profile.
   The exclusion of links and a context will be there and nowhere else.
3. `ModelBoard` calls `render` when those arguments change, never in response to selection, hover or zoom.
4. `BoardCanvas` parses the SVG as an SVG document, drops unsafe addresses, and puts it on the page; tracing and selection set classes on it through `board-trace.ts`.
5. Pressing a box gives its lines to the editor through the hook; the editor's caret gives a box to the drawing the same way.
   While the text is behind, the marked lines move with their text and the caret selects nothing, as in the mock.
6. `pl:board` is marked on the first frame after a new drawing, as `pl:painted` is for the text.
7. The address says which side is shown, and `Project.tsx` shows it.
   Architecture is `Workspace` exactly as today, with the switch and today's notices in its `canvasNotice` place.

8. The project's undo list lives in `use-project`, above both sides, so the header's Undo spans the switch; the editor's own Ctrl+Z starts afresh.

## Complexity estimates

Counted from the design; measured with ESLint before the pull request.

| Function | File | CC | Limit |
|---|---|---|---|
| `diagramsOf`, `engineOptions`, `fileName` | `board-view.ts` | 4, 4, 1 | 12 |
| `linesOf`, `boxAt`, `eventAt`, `lineBefore`, `renamed` | `board-lines.ts` | 6, 9, 5, 7, 6 | 12 |
| `readAddress`, `writeAddress`, `sideOf` | `side.ts` | 4, 2, 3 | 12 |
| `indexBoxes`, `lineage`, `traceWords` | `board-trace.ts` | 4, 6, 8 | 12 |
| `scaleFor`, `zoomAt`, `wheelAxis` | `board-zoom.ts` | 5, 3, 9 | 12 |
| `loadEngine` | `eventline-app.ts` | 2 | 12 |
| Largest function of `use-model-view` | `use-model-view.ts` | 7 | 12 |
| `ModelPage`, its edge keys | `ModelPage.tsx` | 8, 6 | 15 |
| `ModelBoard` | `ModelBoard.tsx` | 11 | 15 |
| Largest handler of `BoardCanvas` | `BoardCanvas.tsx` | 9 | 15 |
| `Project` | `Project.tsx` | 4, from 2 | 15 |
| `useProject` | `use-project.ts` | 17, unchanged: `starter.ts` decides which draft a first visit gets | 17 |

`playground.js` `drawBoard` measured CC 22 and `traceBoard`'s `show` CC 15; both are split above.

## Tests

- **Pure functions**: each branch; the starter model compared with the text in `playground.js`; `boxAt` on the cases of eventline's `playground.test.js`, the processor and implied read model among them; `safeHref` against `playground.js`'s.
- **One model, many calls**: `render` for all four diagrams leaves the cached model deep-equal to a fresh parse, on every example; this guards FR-006 (it held on 2026-12-25, research R3).
- **e2e**: one spec per scenario of User Stories 1 to 4 and the edge cases of PR A, with the chunk blocked for scenario 6, axe on both themes, and the five widths of FR-034.
- **Existing specs that change**: those that open a first visit and expect an empty text, and those that measure the 48rem column; each is listed in the pull request.
  With D11, a spec that opens a saved project with Architecture on asks for `&side=architecture`.

## Size

About 1,000 lines of app code, 350 of unit tests and 450 of e2e in PR A, beside this spec.
All of slice 2 in one pull request would be about twice that.

## PR B: large models and links

Measured on `598edf9`, 2026-12-25: `/` 271.82 kB from 270.40 kB, the drawing's chunk 67.93 kB from 65.18 kB.

```text
products/productline/app/
├── src/lib/model/contexts-view.ts           large or not, what is drawn after an edit, a line's context, name matches, a name's place
├── src/lib/model/name-facts.ts              what the model says about a name
├── src/lib/model/board-view.ts              + the engine's options with a context or links, and where a link leads
├── src/hooks/use-model-view.ts              + context, links and unfolded in the view
├── src/components/model/use-places.ts       which part is drawn, and the ways to a context, a name or a link's target
├── src/components/model/ContextBar.tsx      lazy: the Context list, the contexts beside, Find a name
├── src/components/model/ContextOverview.tsx lazy: the cards
├── src/components/model/NamePanel.tsx       lazy: the folding panel
├── scripts/make-model-large.mjs             writes the 72 kB fixture from the mock's own generator
└── e2e-productline/{contexts,links}.spec.ts
```

1. `use-places.ts` is beside the components and not in `src/hooks/`, so no build rule has to name it: `src/components/model` is already kept out of the other two builds.
2. The choice is kept with the names of the contexts there were, so a context whose name is retyped is the one in its place, and a pasted model that shares none of them opens as a new one.
3. A name's box id is worked out from the model, so asking for one needs no drawing first; after the drawing arrives, a box that is not in it is said to be missing.
4. The engine writes a link inside its box. A box is a button here, which must not hold a link, so the badge is moved beside its box and pressing the box presses the badge.
5. Links point at the names of the downloaded files, so they also work between downloads kept in one folder.
6. The larger fixture of PR A has several contexts and more than 60 names, so the timing specs choose Everything first and still measure all of it.

| Function | File | CC measured | Limit |
|---|---|---|---|
| `shownIn`, `placeOf`, `contextAt` | `contexts-view.ts` | 8, 9, 4 | 12 |
| `factsOf` and its parts | `name-facts.ts` | 5, 3 | 12 |
| `usePlaces`, its largest function | `use-places.ts` | 3, 6 | 15 |
| `ModelBoard` | `ModelBoard.tsx` | 13 | 15 |
| `ModelPage` | `ModelPage.tsx` | 13 | 15 |
| Largest of `ContextBar`, `NamePanel`, `BoardCanvas` | | 10, 10, 9 | 15 |

## PR C: checks

Measured 2026-12-25: `/` 273.18 kB from 271.82 kB, the drawing's chunk 69.36 kB from 68.06 kB.

```text
products/productline/app/
├── src/lib/model/findings.ts            order, counts, worst mark by line, messages by box
├── src/lib/model/contexts-view.ts       + whether a text is still the model that was being edited
├── src/components/model/use-findings.ts the engine's check, a frame after the drawing
├── src/components/model/Findings.tsx    lazy: the summary, the four profiles and the list, under the status line
├── src/components/model/use-places.ts   + from a finding to its lines, box and context
├── src/components/model/FindingMarks.tsx the marks in the editor's margin
├── src/components/model/BoardCanvas.tsx + the badges
└── e2e-productline/findings.spec.ts     each profile against the command-line tool
```

1. `check` runs in a timer after the first frame that shows the drawing, so it is outside the 300 ms; on the 72 kB model it takes under 5 ms in every profile.
2. The fixes are the engine's words. spec 081's `frontline-fix.ts` writes lines and judges them, but FR-053 keeps this page from changing the model, so nothing of it is reused.
3. frontline's app shares the editor since spec 081, so the marks go into the editor's layer from outside it and frontline's build stays byte-identical.
4. A pasted model counts as another one when under half of its names were in the last one, whatever its contexts are called.
   It then opens as a new one does, so a large one opens on its overview.

| Function | File | CC measured | Limit |
|---|---|---|---|
| `marksOf`, `inOrder` | `findings.ts` | 6, 5 | 12 |
| `shownIn` | `contexts-view.ts` | 8 | 12 |
| `point` | `use-places.ts` | 10 | 15 |
| `ModelPage` | `ModelPage.tsx` | 14 | 15 |
| `Findings` | `Findings.tsx` | 8 | 15 |

## PR D

- **One file**: `src/styles/productline.css` gives the values of `theme.css` other values, so eventline's and archline's parts, the menus and the dialogs follow; `Project.tsx` imports it, so no other build holds it.
- **Blocks of values**: dark, light, and one for Architecture's drawing and the panel beside it, which is the same in both modes and can be changed there alone. A side to come, such as Screens on its grey board, adds a block of its own.
- **Contrast in Architecture's drawing**, which axe does not judge: every text is at 4.5:1 or more on the paper, on a part, on a traced part and on one just added.
- **White controls**: buttons, fields, groups of choices, menus and messages take a set of the same values, as the mock's controls do. In the dark mode a dialog is navy, for the mock has none.
- **A button that is on** is ink; on navy it has a white outline, as ink alone does not show there.
- **The mode** is `data-mode` on the page, which `use-mode.ts` reads and sets. A script that `vite.config.ts` puts in the head of productline's page sets it before the first paint; the styles are in the head too.
- **Where the button goes**: below 640 px, and on Architecture also from 640 to 767 px and from 1024 to 1199 px, the header would leave the project's name no room, so the projects menu has the switch.
- **Left out**: the mock's 24 px lines, which show less text, and all of D12.
- B and C use the adapter, the hook and the pure files of PR A, and add no import of their own.

## Risks

1. **The first visit downloads the chunk too**, about 340 kB in all; the text works before it arrives. The team lead approved this.
2. **All of a very large model before PR B**: 72 kB took 72 ms to parse, render and put on the page here, inside the budget, but it is unreadable until the picker lands. eventline's app has the same limit today.
3. **Two drawings with Architecture on**: only the side that is shown draws, so a key never pays for both.
4. **The starter model changes what an empty browser shows**, which many e2e specs start from; the helper that opens a blank project takes the change in one place.
5. **Other work in this app**: another pull request there can touch `vite.config.ts`, the weight check and the standards document, as `feat/frontline-docs` did; this branch is updated from `main` again before its pull request opens.

## Complexity Tracking

| Accepted cost | Why | Simpler alternative rejected |
|---|---|---|
| Port of `playground.js`'s tracing, line finding and zoom | It exports none of them, works on fixed element ids, and FR-063 keeps eventline's files as they are | Mounting `playground.js` inside React: 57 kB of source with its own editor, status and checks to switch off |
| A second lint rule for `import()` | `no-restricted-imports` does not see dynamic imports: a sample with three of them passed lint | Trusting review |
