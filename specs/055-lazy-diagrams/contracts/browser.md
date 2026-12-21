# Contract: the browser scripts

## `site/eventline.js` -> `window.eventline`

Same exports as `lib/index.js`, plus `modules` (data-model.md "Bundle").
Before `site/diagrams.js` has loaded, `render()` for any kind but `eventmodel`, for `eventmodel` with `links`, or to `mermaid` or `dot`, and `linkMap()`, throw an Error with `code` `NOT_LOADED`; so does `check()` on a model with an `@link` to a non-board diagram.
After it has loaded, every call returns or throws exactly as `lib/` does.

## `site/diagrams.js` -> `window.eventlineDiagrams`

Must be loaded after `site/eventline.js`; exports as data-model.md "Split entry".
Not a public API: pages load it through the playground's loader, never by name in a script tag.

## `window.EventlinePlayground.loadDiagrams(base, retry)`

Resolves `true` when the split file is available, `false` when it failed to load; adds at most one script per call and never one while a load is in flight or after success (data-model.md "Loader state").
