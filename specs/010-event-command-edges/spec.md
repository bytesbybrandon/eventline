# Feature Specification: Draw event to command edges for on [...] reads

**Feature Directory**: `specs/010-event-command-edges`

**Created**: 2026-12-14

**Status**: Approved

**Input**: User description: "Issue #103 (https://github.com/bytesbybrandon/eventline/issues/103): a command's `on [...]` events are what it decides from, but the event model board does not draw them; they only appear as a `checks ...` note under the command, because docs/ARCHITECTURE.md says no edge runs from an event into a command. Draw an edge from each event a command reads in `on [...]` to the command, in its own "decides from" style, distinct from the dashed read model read."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See what a command decides from on the board (Priority: P1)

A modeler writes `addItem(cartId, sku) on [cart-opened(cartId)]` and opens the board.
An arrow runs from the `cart-opened` box to the `addItem` box, drawn in a "decides from" style that differs from the dashed read model arrow, and the legend names it.

**Why this priority**: since #82 and #89 the language teaches deciding from events, and the board must draw what the model states.

**Independent Test**: Build the board for a model where one command records an event and a later command reads it in `on [...]`, and check the edge, its kind and the legend.

**Acceptance Scenarios**:

1. **Given** a command that reads an event recorded by an earlier command, **When** the board is drawn, **Then** an edge of the "decides from" kind runs from the event box to the command box.
2. **Given** a command that reads a read model with `from [...]` and an event with `on [...]`, **When** the board is drawn, **Then** the read model arrow stays dashed and the event arrow uses the new style.
3. **Given** a board with at least one such edge, **When** it renders as SVG, **Then** the legend has an entry for the new style.
4. **Given** a board in the playground, **When** a command box is lit, **Then** lineage tracing in `site/playground.js` follows the decides-from arrows, so the events it decides from, and what fed them, light with it, and the readout lists those events under "Fed by".

---

### User Story 2 - Read how a fact is read from the edge (Priority: P2)

A modeler writes `request-logged*(userId, window: 60s) as recent`.
The edge for that fact says it reads every matching event, over the last 60 seconds, under the name `recent`.

**Why this priority**: a `*` fact and a plain fact mean different things (absence-safe or not), and the edge is now where the reader looks.

**Independent Test**: Build the board for a command with a plain fact, a `*` fact, a windowed fact and an aliased fact, and check each edge label.

**Acceptance Scenarios**:

1. **Given** a plain fact, **When** the board is drawn, **Then** its edge has no label.
2. **Given** a `*` fact, a windowed fact and an aliased fact, **When** the board is drawn, **Then** the labels read `*`, `*, window 60s` and `as recent` as written, joined with ", " when combined.

---

### User Story 3 - See the same reads in Mermaid, DOT and the system diagrams (Priority: P3)

A modeler exports the event model as Mermaid or DOT, or opens the data flow and containers diagrams.
Mermaid and DOT carry the dotted edges, and the data flow names the events each command reads.

**Why this priority**: today Mermaid and DOT drop the `checks` note entirely, so an exported event model loses what commands decide from.

**Independent Test**: Run `diagram eventmodel -f mermaid` and `-f dot` on `examples/rate-limiter.dsl` and look for the edges.

**Acceptance Scenarios**:

1. **Given** a model with `on [...]` facts, **When** it exports as Mermaid or DOT, **Then** the edges appear in a style that differs from the read model read.

---

### Edge Cases

- A fact nobody records (`(assumed)` or `(declared)`) has no event box, and stays in the `checks` note (FR-003), unless a policy starts on that event: then `triggerEvent` gives it an assumed or declared box, and the fact gets an edge like any boxed event (FR-001).
- A command reads an event it records itself, such as `username-claimed*` under `claimUsername`: the event box hangs directly under the command and gets a return arrow (FR-005).
- A command reads an event that a later command or a policy records, so the event box sits right of the command and the edge loops back (FR-005).
- The same event appears twice in one `on [...]` list, for example under two aliases: one edge per event and command pair, with both labels (FR-004).
- A command that a policy calls but nobody declared (`not modeled`) has no `on [...]` and gets no edges.
- `showUnused: false` drops unused read models and the edges that touch them; it never drops events, so decides-from edges survive pruning.
- Command column order already uses `on [...]` facts and does not change.

## Clarifications

### Session 2026-12-14

- Q: Which style and legend entry does the edge get? → A: A dotted line with a solid arrowhead; the SVG legend adds "dotted arrow = decides from (on [...])" after "dashed arrow = read model read".
- Q: Does the `checks ...` note stay, shorten or go? → A: It lists only the facts that have no event box, such as `checks stock-reserved (assumed)`, and is dropped when every fact has an edge.
- Q: How are `*`, windowed and aliased facts labelled? → A: The label mirrors the source, joined with ", ": a plain fact has no label, then `*`, `window <duration>` and `as <alias>`, for example `*, window 60s, as recent`.
- Q: What happens when the event sits right of the command, or under it? → A: Every edge is drawn; an event to the right loops back as a `from [...]` read does, and a command's own event gets a short return arrow on the box's right side.
- Q: How do the other diagrams and exports show it? → A: Mermaid and DOT event model exports get the edges (DOT `style=dotted`, Mermaid `-.->` with a `linkStyle` dash pattern unlike a read); the data flow `Event log -> command` edge is labelled with the events; containers are unchanged.
- Q: An event read twice under two names: one arrow or two, and which label? → A: One arrow, with both labels joined by "; ", for example `*, as sameDelivery; *, as forInvoice`.
- Q: Does playground lineage highlighting follow the new arrows? → A: Yes; tracing in `site/playground.js` follows decides-from arrows like any other.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The board MUST add one edge from `evt:<name>` to `cmd:<command>` for each distinct event a command names in `on [...]` that has an event box, with a new edge kind `decides`, so the board graph, the SVG and `data-from` / `data-to` all carry it. An event has a box when a command or policy records it, or when a policy starts on it (`triggerEvent` draws it assumed or declared); all of these get the edge. The edges and the `checks` notes MUST be decided in a new phase that runs after `placePolicies` in `layoutBoard`, because policies add event boxes; `placeCommands` stops building the checks part of the note.
- **FR-002**: In SVG the edge MUST be drawn with `stroke-dasharray="1.5 3"` and the usual `#arr` arrowhead; the read model read keeps `stroke-dasharray="5 4"`. The SVG legend MUST add the text "dotted arrow = decides from (on [...])" after "dashed arrow = read model read" when the board has at least one such edge, and the SVG width MUST grow to fit the second entry. The `<desc>` link count counts these edges, so it changes for any model with boxed `on [...]` facts; a model with none, such as the `2 links` test in `test/diagram.test.js`, keeps its count.
- **FR-003**: The `checks ...` note MUST list only the facts that have no event box, keeping today's `*`, `(assumed)` and `(declared)` marks, and MUST be absent when every fact has an edge. The node's `checks` array MUST hold the same list (the facts without a box, labelled as today), so tests on `n.checks` keep testing the note. Facts nobody records stay a note, not a node.
- **FR-004**: Each edge label MUST mirror the source, joined with ", ": nothing for a plain fact, `*` for a wildcard fact, `window <value>` when the fact's args hold `window: <value>` (a duration or a name such as `currentMinute`), and `as <alias>` for an alias. A fact with `*`, a 60s window and alias `recent` reads `*, window 60s, as recent`. `@fresh`, `@eventual`, `@strong` and `@optional` are not shown. When one command reads the same event more than once, the facts MUST be grouped by event name before `addEdge` is called (its dedupe key includes the label), and the one edge's label is the distinct non-empty fact labels in source order joined with "; ", for example `*, as sameDelivery; *, as forInvoice`.
- **FR-005**: Every fact with an event box MUST get an edge. An event in a column right of its command MUST use the generic back-loop path of `renderBoard` (`edgePath(a, b, back = true, bump)`), not the vertical route of a read model read; an event in a column left of it uses the generic forward path. Arrows that cross boxes on the way stay with #102. A command's own event, hung under it in the same column, MUST get a short return arrow from the event's right edge up to the command box's right side, apart from the emit line on its left.
- **FR-006**: `docs/ARCHITECTURE.md` MUST change three lines; processors still get no edge from an event, since #104 covers automations and implied read models.
  The One rule bullet "Facts nobody emits show as `(assumed)`, or `(declared)` when the model declares them, in the command's `checks` note, not as nodes." becomes:
  "A command's `on [...]` fact that nobody emits shows as `(assumed)`, or `(declared)` when the model declares it, in the command's `checks` note, not as a node, unless a policy starts on that event and so gives it a box."
  The board bullet "No edge runs from an event into a command or a processor." becomes:
  "A dotted "decides from" arrow runs from each event box a command reads in `on [...]` to the command; no edge runs from an event into a processor."
  Its continuation "A command's `on [...]` facts are a `checks ...` note." becomes:
  "The command's `checks ...` note keeps only the facts that have no box."
- **FR-007**: `boardToGraph` MUST map `decides` to a new edge style value `dotted` (reads stay `dashed`, the rest `solid`), and `toMermaid` and `toDot` MUST handle it. DOT writes `style=dotted`. Mermaid writes `-.->` and, after the edges, one line `linkStyle <i>,<j>,... stroke-dasharray:1.5 3` listing the zero-based positions of the dotted edges among the edges actually written; reads stay `-.->` with no `linkStyle`. Both keep the edge labels. The data flow diagram's `Event log -> command` edge MUST be labelled with the events the command reads, shortened as the log to read model edge is. The containers diagram is unchanged.
- **FR-008**: The guarantee goldens MUST be regenerated on purpose with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and the PR MUST explain each changed golden.
- **FR-009**: `node scripts/build-site.js` MUST be rerun so the site board image and bundle match, and the docs MUST stay one sentence per line with no em dashes.
- **FR-010**: Any change to a P0 function (`placeCommands`, `layoutBoard` and its new phase, `boardToGraph`, `toMermaid`, `toDot`, `renderBoard` edge drawing and legend, and `traceBoard` in `site/playground.js`) MUST record `node scripts/bench.js` before and after in the PR.

### Out of scope

- Edges from events into processors, and the implied read models of automations: #104.
- Arrows that cross boxes: #102.
- Any change to the language, the parser or the validation rules.

### Key Entities

- **On fact**: `{ name, wildcard, args, alias?, freshness?, optional? }` from `lib/parser.js` `parseFact`; a window is written inside `args` as `window: <duration>`.
- **Board edge**: `{ from, to, kind, label }` in `lib/diagram/board.js`; kinds today are `triggers`, `tree`, `emits`, `projects`, `reads`, `invokes`; this change adds `decides`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For `examples/rate-limiter.dsl`, the board has a "decides from" edge from `user-auth-succeeded` to `makeRequest` and a return arrow from `request-logged`, labelled `*, window currentMinute`.
- **SC-002**: For the twitter example, `likeTweet` keeps `tweet-exists (assumed)` in its note, and `deleteTweet` gets a decides-from edge from `tweet-created` while `tweet-created` leaves its note.
- **SC-003**: All existing tests pass after the intended updates to `test/diagram.test.js` checks-note assertions and the regenerated guarantee goldens.
- **SC-004**: Board build time for the 30 kB bench model stays inside the P0 budget (< 50 ms for parse + check + board).

## Assumptions

- The old `given` edge kind removed in b412cd2 is not revived by name; `svg.js` still tests for `given`, and that dead branch can go with this change.
- Playground lineage tracing (`traceBoard` in `site/playground.js`) walks every `.ed` element, so its behaviour changes to follow decides-from arrows; the plan confirms whether its code needs any change beyond that.
