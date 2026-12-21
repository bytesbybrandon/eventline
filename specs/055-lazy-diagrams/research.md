# Research: Load diagram kinds on demand

## R1: What the bundle weighs, part by part

Decision: measure marginal gzip bytes by rebuilding `site/eventline.js` with one part stubbed per row (spec Measurements).
Rationale: it is the test's own method, gzip of the whole file, and shows what removing a part saves.
Alternatives considered: minifying each module alone (ignores shared compression context, overstates small parts).

## R2: Which code the non-board kinds reach outside their own files

Decision: the split file needs `lib/model.js`, `lib/summary.js`, `lib/keywords.js`, `lib/flows.js`, `lib/diagram/svg.js` and `lib/diagram/geometry.js`, all already in the main bundle, so the main bundle publishes them.
Rationale: read from the requires of `system.js`, `flow.js`, `graph.js` and `export.js`; the prototype ran with exactly these six.
Alternatives considered: let the split file bundle its own copies (duplicates `geometry.js`, about 5 kB, and two copies of `Model` state could diverge).

## R3: Who calls the builders besides a tab

Decision: `linkMap` (links on, any tab) and `linkIssues` (via `check()`, an `@link` naming a non-board diagram) also need them; the page loads the split file then (owner answer Q2).
Rationale: `inventory` builds every kind; `entryOf` rethrows unknown codes, so `NOT_LOADED` surfaces instead of hiding a diagram.
Alternatives considered: degrade links or the `link-target` check before the load (changes output; rejected by the owner).

## R4: Splitting graph drawing out of `svg.js`

Decision: move `layoutLayered` and `renderGraph` to `lib/diagram/graph.js` (owner answer Q3).
Rationale: the bundler swaps whole modules; a file move keeps both functions byte for byte.
Alternatives considered: text surgery in the build (fragile), keeping graph drawing in main (61,655 bytes).

## R5: Retry after a failed load

Decision: no timer; an edit never retries, every other caller retries at once (spec FR-006).
Rationale: a debounced edit firing a request per keystroke on a dead connection is noise; a click is an explicit ask.
Alternatives considered: a 30-second back-off (adds a clock to test).

## R6: Cache skew after a deploy

Decision: no version query.
Rationale: GitHub Pages caches for minutes, a reload fixes it, and a query on `diagrams.js` alone would not version the cached `eventline.js` it pairs with.
Alternatives considered: `?v=<hash>` written into `playground.js` by the build.
