# Data Model: Load diagram kinds on demand

No model or output data changes; these are the build and page entities.

## Bundle

- `code`: the minified script.
- `bundled`: paths read from disk, relative to `products/eventline`.
- `external`: paths an externals entry replaced.
- `modules` (main only): `window.eventline.modules`, path -> module exports, exactly `lib/model.js`, `lib/summary.js`, `lib/keywords.js`, `lib/flows.js`, `lib/diagram/svg.js`, `lib/diagram/geometry.js`.
- Validation: the split file's `bundled` is exactly its entry, `lib/diagram/system.js`, `flow.js`, `graph.js`, `layout.js`, `export.js`; its `external` is the six shared paths; the main bundle's `external` includes `system.js`, `graph.js`, `export.js` and its `bundled` holds none of the split's files.

## Stub

- One per replaced module, exporting the same names.
- `system.js` stub: `BUILDERS` with one wrapper per kind (`context`, `containers`, `dataflow`, `deployment`, `contextmap`, `flow`), plus `short`, `subtitle` and the named builders as forwarders.
- `graph.js` stub: `renderGraph`. `export.js` stub: `toMermaid`, `toDot`.
- Behaviour: if `window.eventlineDiagrams` is set, call the same name on it; else throw `Error('The diagram file has not loaded yet.')` with `code: 'NOT_LOADED'`.

## Split entry (`scripts/diagrams-entry.js`)

Exports `BUILDERS`, `context`, `containers`, `dataflow`, `deployment`, `contextMap`, `short`, `subtitle` (from `system.js`), `renderGraph` (from `graph.js`), `toMermaid`, `toDot` (from `export.js`); published as `window.eventlineDiagrams`.

## Loader state

| State | On `loadDiagrams(base, retry)` | Next state |
|---|---|---|
| idle | add one script | loading |
| loading | return the shared promise | loading |
| loaded (`window.eventlineDiagrams` set) | resolve `true`, no request | loaded |
| failed, `retry` false | resolve `false`, no request | failed |
| failed, `retry` true | add one script | loading |

A script `onload` moves to loaded only if `window.eventlineDiagrams` is then set, and to failed otherwise (a page that served something else must not loop redrawing); `onerror` moves to failed; both settle the shared promise.

## Pending redraw

One flag per playground: set when `drawBoard` starts a load or waits on one, cleared when the redraw runs, so any number of edits during a slow load give exactly one redraw when the file arrives.

## Page messages

- Board area while loading: `Loading the diagram…`.
- Board area after a failed load: `Couldn't load the diagram file. Check your connection and try again.`
- Findings while loading link checks: `Loading link checks…`; after a failed load: `Couldn't load the diagram file; link checks skipped.`
