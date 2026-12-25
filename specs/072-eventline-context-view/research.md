# Research: draw a large eventline model one context at a time

## R1: Narrow inside the renderers, not by deriving a second model

- **Decision**: draw a selection of the whole, untouched model (plan, "The selection").
- **Rationale**: `research/narrow-probe.js` runs the reference mock's narrowing on main and prints, on 2026-12-25:

  ```text
  findings, whole model:    command-inputs, freshness, unknown-actor, unpublished-event
  findings, narrowed model: assumed-events, boundaries, unknown-actor, unknown-boundary, unknown-context
  narrowed board labels:    from url-created | not declared | repeat · not declared | assumed event (nothing records it)
  cached board returned after narrowing in place: true
  Management nodes on the context map: 2
  ```

  The narrowed model draws `Management.ShortUrls` as not declared, loses the recorder of `url-created`, reports four findings the whole model does not, and, once a model has been drawn, returns its cached whole board.
  On the generated large model the same narrowing drew 1 to 4 `assumed` marks per context.
- **Alternatives considered**: a narrowed copy that keeps stubs for foreign recorders (rejected: every phase and every rule would have to learn what a stub is, and box ids would still depend on which scopes the copy keeps); filtering the finished whole board (rejected: it pays the whole board's cost, about 83 ms on the large model, for every context).

## R2: Where the shared functions live

- **Decision**: `contexts`, `contextOf`, `contextTies`, `contextNames` and `largeModel` go in `lib/summary.js`.
- **Rationale**: `scripts/build-site.js` lists `summary.js` in `SHARED`, so it is bundled once in `site/eventline.js` and reused by `site/diagrams.js`; `lib/diagram/system.js` is split into `site/diagrams.js` behind a stub, so a function there would throw `NOT_LOADED` before that file loads.
  `lib/model.js` is not shared, and putting the functions there would bundle it twice.
- **Alternatives considered**: a new `lib/contexts.js` added to `SHARED` (fine, but one more module and one more stub list entry for no gain).

## R3: The wording of the marks

- **Decision**: an event recorded only elsewhere reads `recorded in Catalog` (or `recorded in Catalog, Orders`, or `recorded outside any context`), and in a checks note `product-added (recorded in Catalog)`; a read model, command or named policy of another scope reads `in Management` or `outside any context`; all are dashed.
- **Rationale**: the board already writes `from <event>` in a read model's note for a source with no box (seen in the probe as `from url-created`), so `from Catalog` would read as an event named Catalog.
  `declared · Shop` is the existing precedent for naming a context in a sub-label, and dashed outlines already mean "stated, but not drawn here".
- **Alternatives considered**: `from Catalog` (collides, above); `· Catalog` alone (does not say whether it was recorded or declared there).

## R4: One context or every recording context

- **Decision**: `deps` and `events` counts use one context per event (FR-012); ties and marks use every recording context.
- **Rationale**: the context map draws an arrow from each recording context today, and the spec requires the listing's pairs to equal the map's; a mark that named only the first recorder would hide one.
  The spec's FR-012 was corrected to say this after approval, because its last sentence said one context everywhere, which contradicted FR-006's edge case and FR-009.
- **Alternatives considered**: one context everywhere (would change the context map's arrows for events recorded in two contexts).

## R5: Line order across files

- **Decision**: "written order" and "first by line" compare the statements' `line`.
- **Rationale**: `lib/folder.js` joins a folder's files in name order into one text with a source map, so `line` already orders by file, then line.
- **Alternatives considered**: none needed.

## R6: Measuring SC-001

- **Decision**: `context-view.test.js` renders, in one process, the whole board and the boards of three contexts (Stock, Messages, Customers), one warm-up each, then nine timed renders each on fresh parses of the large model, and compares medians (at most a fifth) and widths (at most a tenth); the bench adds a row with absolute times.
- **Rationale**: the board cache makes a second render of one model free, so each timed render needs its own parsed model; a ratio holds across machines where 15 ms would not.
  The probe measured the whole board at 83 ms and 102,744 px, and one context at 1 to 9 ms and about 4,800 to 7,000 px.
- **Alternatives considered**: an absolute limit (flaky in CI).

## R7: Did-you-mean

- **Decision**: `nearest` from `@productline/kernel/nearest`, as `flow-step` uses it.
- **Rationale**: one suggestion style across the CLI.
