# Research: The Model aspect, first slice

## R1: The alias (FR-001 to FR-005)

**Decision**: three exact alias entries in `vite.config.ts`, `eventline-app/complete`, `eventline-app/editing` and `eventline-app/comments`, to `products/eventline/site/app/complete.js`, `site/app/editing.js` and `lib/comments.js`, all three in `optimizeDeps.include`; only `src/lib/eventline-app.ts` imports them, with a `.d.ts` beside it for their types.
**Rationale**: the probe of 2026-12-25 showed the build bundles the UMD files as CommonJS and the dev server does the same once they are prebundled; `blockComments` comes from the very file `editing.js` requires, so the bundle holds one copy of it from the source (plus the tarball formatter's own, as the spec notes).
**Alternatives considered**: one folder alias with `../../lib/comments.js` through it (reads as a path escape); the main `eventline-axi` entry for `blockComments` (pulls in the rules and drawing).

## R2: One parse per text (FR-053)

**Decision**: `src/lib/model/parse-cache.ts` exports `createParseCache(parse)`, a `parse` that keeps the last two texts with their model or error and returns or rethrows the kept one; `use-project` makes one per tab and injects it into `openArchitecture` and `translate`, and the status line and completion read the same call.
**Rationale**: a redraw calls `parse` from `importEventlineDsl`, `isEmptyModel` and `decodeDocument`, then `translate` again when the text does not draw; two entries cover the current text and `drawn`; `importEventlineDsl` leaves the model deep-equal to a fresh parse (probed on the seven examples), and the cache's callers only read.
**Alternatives considered**: caching in `src/lib/archline.ts` (archline's `/app` uses it); reusing `draftOf`'s result (it is inside the store module and returns archline's draft, not eventline's model).

## R3: The highlighter (FR-021)

**Decision**: port `hlLine`, `unblocked` and `paint` from `site/playground.js` to `src/lib/model/highlight.ts` with the same HTML and class names, and test it against the original: `test/highlight.test.ts` cuts the functions out of `playground.js` by their markers, evaluates them, and compares the output on every line of every example.
**Rationale**: identical output is the parity claim; the test fails the day either side drifts, until lane B3 retires the original.
**Alternatives considered**: tokens as React elements (another rendering to prove equal); extracting a shared module (changes the homepage).

## R4: Editing in a React textarea (FR-023, FR-031 to FR-042)

**Decision**: the textarea stays controlled by `use-project`'s text; every completion and help goes through `document.execCommand('insertText' | 'delete')` on the textarea, as `editor.js` does, and the resulting `input` event is ordinary typing; the mirror, the marks, the outline and the list are siblings in one relatively placed box, positioned with a hidden probe as `editor.js` `measure` does.
**Rationale**: it keeps one browser undo step per help (FR-023) and the burst path of spec 071 unchanged.
**Alternatives considered**: setting `value` directly (loses the browser's undo); a code editor library (new dependency, new look).

## R5: The projects menu and the header (FR-008, FR-010 to FR-019)

**Decision**: `ProjectsMenu` is archline's `DropdownMenu`, whose content unmounts while closed (FR-011); rename and delete use archline's `dialog` and `ConfirmDialog`; the delete undo is the app's toast with an action; `ProjectBar` (menu, name, saved state) goes into `AppHeader` after the Logo link through `Workspace`'s `projectBar`, and into `Project.tsx`'s Model-alone header, where it replaces the `storage-warning` badge.
**Rationale**: archline's components only, as the spec's Assumptions say; one bar for both headers.
**Alternatives considered**: a popover with its own list (another component for the same job).

## R6: Unit tests for the pure modules

**Decision**: `products/productline/app/test/*.test.ts` run with `node --test`, which strips types in Node 22.24; the pure modules import each other with relative `.ts` paths and no `@/` alias, and the app's `package.json` gains `"test": "node --test test/"`, so the root `npm test` runs them.
**Rationale**: the highlighter port, the cache and the status text need exact checks that e2e would make slow.
**Alternatives considered**: e2e only (the highlighter comparison needs `playground.js` in Node).

## R7: The pin (FR-006)

**Decision**: the app's `eventline-axi` becomes the 1.30.0 registry tarball URL, and `npm install` updates the root lockfile; `products/productline`'s dev dependency stays `^1.29.0`.
**Rationale**: as `products/archline` pins; slice 2 then needs no dependency change.
**Alternatives considered**: waiting for slice 2 (spec FR-006 puts it here).

## R8: Duplicate (FR-015, FR-019)

**Decision**: store `duplicate(id)` copies `project` as stored when the record has no `practice`; a practice record's copy has the model only; `contract.test.js` line 64 asserts the copy's `project` equals the original's.
**Rationale**: owner answer to question 3.
**Alternatives considered**: a second store function (two meanings of a copy).

## R9: Timing and the 30 kB fixture (SC-002, SC-003)

**Decision**: the editor marks `key` on `keydown` and `painted` on the first animation frame after the mirror changes, and the status line marks `status`; `fixtures/model-30k.dsl` is written once by a small script from `twitter-pure.dsl`'s statements in numbered contexts and committed with the script.
**Rationale**: the same in-page clock as spec 071 SC-001.
**Alternatives considered**: polling in the test (measures the poll).
