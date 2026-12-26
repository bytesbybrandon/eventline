# Research: The Model aspect, second slice

Measured on 2026-12-25 on `d76ab0d`, on one development machine; CI's pinned image decides the budgets.

## R1: Where the engine goes

**Decision**: one chunk with the engine and the drawing pane, loaded by a dynamic import in the adapter and a lazy component after the page is shown.
**Rationale**: the stubs in plan.md "Measured weights": 326.86 kB with the engine in the main script, 266.88 kB without.
**Alternatives considered**: importing only the drawing (the package's `exports` has no such entry, and its main entry brings the checks too, which PR C needs); raising the ceiling (not allowed); loading on demand only (the drawing is the page's main content).

## R2: What a redraw costs

Chromium, `eventline.js` and `diagrams.js` built from the same 1.30.0 source, median of 7, in ms.
"Page" is parsing the SVG, putting it on the page, and layout.

| Model | Boxes | Parse | Render | Page | Sum |
|---|---|---|---|---|---|
| `billing.dsl` | 13 | 0.3 | 1.2 | 1.4 | 2.9 |
| `twitter-pure.dsl` | 26 | 0.2 | 1.0 | 1.9 | 3.1 |
| 30 kB fixture, everything | 338 | 2.1 | 14.2 | 16.4 | 32.7 |
| 30 kB fixture, one context | 26 | 1.2 | 0.7 | 1.9 | 3.8 |
| 72 kB, 20 contexts, everything | 812 | 2.5 | 32.8 | 34.2 | 69.5 |
| 72 kB, one context | 42 | 2.4 | 0.7 | 2.9 | 6.0 |

**Decision**: draw on the main thread after the pause; the budget row is 140 ms and under 160 ms of work.
**Alternatives considered**: a worker (the page's half of the work cannot move there, and the rest is under 35 ms).

## R3: One model for the status line, completion and the drawing

**Decision**: pass the cached model of spec 074 FR-053 to `render`, `contexts` and `check`.
**Rationale**: the app's `eventline-axi/parser` and the main entry export the same `parse`. On all seven examples and the large model, the model stayed deep-equal to a fresh parse after every diagram, with links, with a context, and after all four profiles.

## R4: Contexts (PR B)

**Decision**: `render` with `context`; large with two contexts or more and over 60 commands, read models and events in the rows of `contexts(model)`.
**Rationale**: probed in the published package: `largeModel` and the name of the outside row are not exported; a context with links throws `CONTEXT_LINKS`; the outside row's name throws `UNKNOWN_CONTEXT`.
**Consequence**: a model near 60 names with many named policies or workers can count as large on the command line and not here; exporting the rule in a later engine release would remove the difference.
**Alternatives considered**: a copy of the engine's rule with a test against the package's own (possible, but FR-001 keeps engine rules out of the app); reaching `lib/summary.js` through the alias of spec 074 (a second copy of the engine's code beside the package's); a release first (blocks the slice on a publish).

## R5: Where the drawing goes with Architecture on

**Decision**: `Project.tsx` shows either `ModelPage` or `Workspace`, and the switch sits in the drawing pane on one side and in `canvasNotice` on the other.
**Rationale**: `Workspace` is in archline's build, which must stay byte-identical, so it can take no new prop.
**Alternatives considered**: a prop that replaces the canvas (changes archline's build); a layer over the canvas (hides archline's drawing from sight but not from assistive technology).

## R6: Lint for dynamic imports

**Decision**: a `no-restricted-syntax` rule on `ImportExpression` for the engines' package names and `eventline-app/`, in each block that sets that rule, and a path entry for the bare `eventline-axi`.
**Rationale**: a scratch component with `import("eventline-axi")`, `import("eventline-app/complete")` and `import("archline-axi")` passed today's lint.

## R7: The starter model

**Decision**: a copy in `starter.ts`, compared in a test with the text in `playground.js`, as slice 1 does for the highlighter.
**Rationale**: `playground.js` exports nothing and must not change.

## R8: Undo in the text across a switch

**Decision**: a text box nobody has typed in since it appeared sends Ctrl+Z and its opposites to the project's undo.
**Rationale**: probed in Chromium 161 with a text box holding typed text: undo survives `display: none`, but nothing is undone after `appendChild`, `moveBefore`, or leaving the page and coming back, nor after the value is set by script.
So one text box carried between the two sides loses its undo too, and keeping both mounted loses it as soon as the other one is typed in.
The project's list already holds each burst of typing and is not unmounted.
**Limit**: the project's steps are bursts and not single edits, and may include an Architecture choice, which the page then says.
**Alternatives considered**: an undo list of the app's own for the text (it survives everything, but replaces the browser's undo that the owner chose in spec 069; a follow-up if the limit hurts); falling back to the project's undo when the browser's runs out (the project records the browser's undos as edits, so the next press would redo them).
