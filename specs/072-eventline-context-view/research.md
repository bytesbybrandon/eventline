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
  large model bytes: 72452
  whole board: {"ms":"52.7","width":102744,"assumed":1,"notDeclared":0}
  Stock, mock narrowing: {"ms":"0.9","width":6235,"assumed":3,"notDeclared":0}
  Stock, selection approximation: {"ms":"0.8","width":6235,"assumed":3,"notDeclared":0}
  Messages, mock narrowing: {"ms":"0.9","width":7011,"assumed":4,"notDeclared":0}
  Messages, selection approximation: {"ms":"0.9","width":7011,"assumed":4,"notDeclared":0}
  Customers, mock narrowing: {"ms":"0.6","width":4759,"assumed":1,"notDeclared":0}
  Customers, selection approximation: {"ms":"0.6","width":4759,"assumed":1,"notDeclared":0}
  ```

  Times are medians of nine renders, each on a fresh parse, after a warm-up.
  The selection approximation filters the statement arrays on a view of the parsed model and leaves events, scopes and indexes as the whole model's, which is what the plan's selection reads; it does not yet draw the marks, so its `assumed` count still includes the foreign events, and one `assumed` on every board is the legend's.

  The narrowed model draws `Management.ShortUrls` as not declared, loses the recorder of `url-created`, reports four findings the whole model does not, and, once a model has been drawn, returns its cached whole board.
  On the generated large model the same narrowing drew up to three foreign events as assumed per context, beside the legend's one.
  The selection costs no more than the mock's narrowing (0.6 to 0.9 ms against 52.7 ms for the whole board), so it buys correctness at no measured cost.
- **Alternatives considered**: a narrowed copy that keeps stubs for foreign recorders (rejected: every phase and every rule would have to learn what a stub is, and box ids would still depend on which scopes the copy keeps); filtering the finished whole board (rejected: it pays the whole board's cost, about 83 ms on the large model, for every context).

## R2: Where the shared functions live

- **Decision**: `contexts`, `contextOf`, `contextTies`, `contextNames` and `largeModel` go in `lib/summary.js`.
- **Rationale**: `scripts/build-site.js` lists `summary.js` in `SHARED`, so it is bundled once in `site/eventline.js` and reused by `site/diagrams.js`; `lib/diagram/system.js` is split into `site/diagrams.js` behind a stub, so a function there would throw `NOT_LOADED` before that file loads.
  `lib/model.js` is not shared, and putting the functions there would bundle it twice.
- **Alternatives considered**: a new `lib/contexts.js` added to `SHARED` (fine, but one more module and one more stub list entry for no gain).

## R3: The wording of the marks

- **Decision**: an event recorded only elsewhere reads `recorded in Catalog` (or `recorded in Catalog, Orders`, or `recorded outside any context`), and in a checks note `product-added (recorded in Catalog)`; a read model, command or named policy of another scope reads `in Management` or `outside any context`; all are dashed, and the legend gains `stated in another context` when a board has one.
- **Rationale**: the board already writes `from <event>` in a read model's note for a source with no box (seen in the probe as `from url-created`), so `from Catalog` would read as an event named Catalog.
  `declared · Shop` is the existing precedent for naming a context in a sub-label.
  On today's board a dashed outline marks a box whose element this board does not show as recorded or written in full: an assumed or only declared event, an implied or planned read model, and a command or read model that is not declared or not modeled; the legend names each kind it uses.
  An element drawn from another context fits that meaning, but it is not any of those kinds, so it gets its own flag and legend item rather than borrowing one.
- **Alternatives considered**: `from Catalog` (collides, above); `· Catalog` alone (does not say whether it was recorded or declared there).

## R4: One context or every recording context

- **Decision**: `deps` and `events` counts use one context per event (FR-012): the first recording statement's by line, and the declaring context only while nothing records the event; ties and marks use every recording context.
- **Rationale**: the context map draws an arrow from each recording context today, and the spec requires the listing's pairs to equal the map's; a mark that named only the first recorder would hide one.
  The spec's FR-012 was corrected twice after approval: first because its last sentence said one context everywhere, which contradicted FR-006's edge case and FR-009; then, at plan review, because it put the declaring context before the recorder, which contradicts LANGUAGE.md ("Inside a `context` the event belongs to that context while nothing records it") and the spec's assumption that an event's context is where it is recorded.
- **Alternatives considered**: one context everywhere (would change the context map's arrows for events recorded in two contexts).

## R5: Line order across files

- **Decision**: "written order" and "first by line" compare the statements' `line`.
- **Rationale**: `lib/folder.js` joins a folder's files in name order into one text with a source map, so `line` already orders by file, then line.
- **Alternatives considered**: none needed.

## R6: Measuring SC-001

- **Decision**: `context-view.test.js` renders, in one process, the whole board and the boards of three contexts (Stock, Messages, Customers), one warm-up each, then nine timed renders each on fresh parses of the large model, and compares medians (at most a fifth) and widths (at most a tenth); the bench adds a row with absolute times.
- **Rationale**: the board cache makes a second render of one model free, so each timed render needs its own parsed model; a ratio holds across machines where 15 ms would not.
  The probe measured the whole board at 52.7 ms and 102,744 px, and one context at 0.6 to 0.9 ms and 4,759 to 7,011 px (an earlier single-shot run, with no warm-up, gave 83 ms for the whole board).
  The time ratio is about 1:60 against the test's 1:5.
  The width margin is thinner: the widest of the three, Messages, is 6.8% of the whole width against the 10% limit, and the marks add a box per foreign source, so the test should pin the widths it sees and the PR should report them.
- **Alternatives considered**: an absolute limit (flaky in CI).

## R7: Did-you-mean

- **Decision**: `nearest` from `@productline/kernel/nearest`, as `flow-step` uses it.
- **Rationale**: one suggestion style across the CLI.

## R8: The measure gate

- **Decision**: put new behaviour in new helpers and keep today's functions' branch counts.
- **Rationale**: CI runs `npm run measure` with `--max-crap tier` (P0 10, P1 15), and `products/eventline/package.json` allowlists `render` at 13, `renderBoard` 17, `placeViews` 11.1, `people` 12.3, `commandGroups` 14.9, `unusedIds` 11.1, `shape` 26 and `deps.js run` 26 at today's values, so any added branch there fails the build; `contextMap` (9.0) and `buildBoard` (8.0) have one or two branches of room.
- **Alternatives considered**: raising the allowlist (needs a recorded why per entry, and the helpers make it unnecessary).

## R9: Cache keys

- **Decision**: the context goes in both the pruned `key` and the full `fullKey` of `buildBoard`.
- **Rationale**: with only `key` carrying it, a narrowed render with `showUnused: false` would prune the whole model's cached full board.
