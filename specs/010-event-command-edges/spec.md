# Feature Specification: Draw event to command edges for on [...] reads

**Feature Directory**: `specs/010-event-command-edges`

**Created**: 2026-12-14

**Status**: Clarified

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
4. **Given** a board in the playground, **When** a command box is lit, **Then** the events it decides from light with it, because the edge carries `data-from` and `data-to`.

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

- A fact nobody records (`(assumed)` or `(declared)`) has no event box today; it stays in the `checks` note (FR-003).
- A command reads an event it records itself, such as `username-claimed*` under `claimUsername`: the event box hangs directly under the command and gets a return arrow (FR-005).
- A command reads an event that a later command or a policy records, so the event box sits right of the command and the edge loops back (FR-005).
- The same event appears twice in one `on [...]` list, or with and without `*`: one edge per event and command pair, as `addEdge` already dedupes by key.
- A command that a policy calls but nobody declared (`not modeled`) has no `on [...]` and gets no edges.
- `showUnused: false` drops unused read models; it never drops events a command reads, because reading counts as using.
- Command column order already uses `on [...]` facts and does not change.

## Clarifications

### Session 2026-12-14

- Q: Which style and legend entry does the edge get? → A: A dotted line with a solid arrowhead; the SVG legend adds "dotted arrow = decides from (on [...])" after "dashed arrow = read model read".
- Q: Does the `checks ...` note stay, shorten or go? → A: It lists only the facts that have no event box, such as `checks stock-reserved (assumed)`, and is dropped when every fact has an edge.
- Q: How are `*`, windowed and aliased facts labelled? → A: The label mirrors the source, joined with ", ": a plain fact has no label, then `*`, `window <duration>` and `as <alias>`, for example `*, window 60s, as recent`.
- Q: What happens when the event sits right of the command, or under it? → A: Every edge is drawn; an event to the right loops back as a `from [...]` read does, and a command's own event gets a short return arrow on the box's right side.
- Q: How do the other diagrams and exports show it? → A: Mermaid and DOT event model exports get the edges (DOT `style=dotted`, Mermaid `-.->` with a `linkStyle` dash pattern unlike a read); the data flow `Event log -> command` edge is labelled with the events; containers are unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The board MUST add one edge from `evt:<name>` to `cmd:<command>` for each distinct event a command names in `on [...]` that has an event box, with a new edge kind (working name `decides`), so the board graph, the SVG and `data-from` / `data-to` all carry it.
- **FR-002**: The edge MUST be a dotted line (for example `stroke-dasharray="1.5 3"`) with a solid arrowhead, distinct from the dashed read model read and the solid trigger and emit arrows. The SVG legend MUST add "dotted arrow = decides from (on [...])" after "dashed arrow = read model read" when the board has at least one such edge.
- **FR-003**: The `checks ...` note MUST list only the facts that have no event box, keeping today's `*`, `(assumed)` and `(declared)` marks, and MUST be absent when every fact has an edge. Facts nobody records stay a note, not a node.
- **FR-004**: Each edge label MUST mirror the source, joined with ", ": nothing for a plain fact, `*` for a wildcard fact, `window <value>` when the fact's args hold `window: <value>` (a duration or a name such as `currentMinute`), and `as <alias>` for an alias. A fact with `*`, a 60s window and alias `recent` reads `*, window 60s, as recent`. When one command reads the same event twice, the one edge takes the first fact's label.
- **FR-005**: Every fact with an event box MUST get an edge. An event right of its command MUST loop back, as a `from [...]` read of a read model on the right already does. A command's own event, hung under it, MUST get a short return arrow on the command box's right side, apart from the emit line on its left.
- **FR-006**: `docs/ARCHITECTURE.md` MUST replace "No edge runs from an event into a command or a processor" with the new rule; processors still get no edge from an event, since #104 covers automations and implied read models.
- **FR-007**: The Mermaid and DOT event model exports MUST include the edges with their labels: DOT as `style=dotted`, Mermaid as `-.->` plus a `linkStyle` with a dash pattern that differs from a read. The data flow diagram's `Event log -> command` edge MUST be labelled with the events the command reads, shortened as the log to read model edge is. The containers diagram is unchanged.
- **FR-008**: The guarantee goldens MUST be regenerated on purpose with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and the PR MUST explain each changed golden.
- **FR-009**: `node scripts/build-site.js` MUST be rerun so the site board image and bundle match, and the docs MUST stay one sentence per line with no em dashes.
- **FR-010**: Any change to a P0 function (`placeCommands`, `toMermaid`, `toDot`, `renderBoard` edge drawing) MUST record `node scripts/bench.js` before and after in the PR.

### Out of scope

- Edges from events into processors, and the implied read models of automations: #104.
- Arrows that cross boxes: #102.
- Any change to the language, the parser or the validation rules.

### Key Entities

- **On fact**: `{ name, wildcard, args, alias?, freshness?, optional? }` from `lib/parser.js` `parseFact`; a window is written inside `args` as `window: <duration>`.
- **Board edge**: `{ from, to, kind, label }` in `lib/diagram/board.js`; kinds today are `triggers`, `tree`, `emits`, `projects`, `reads`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For `examples/rate-limiter.dsl`, the board has a "decides from" edge from `user-auth-succeeded` to `makeRequest` and a return arrow from `request-logged`, labelled `*, window currentMinute`.
- **SC-002**: For the twitter example, `likeTweet` keeps `checks tweet-exists (assumed)` in its note, and facts with boxes leave the note.
- **SC-003**: All existing tests pass after the intended updates to `test/diagram.test.js` checks-note assertions and the regenerated guarantee goldens.
- **SC-004**: Board build time for the 30 kB bench model stays inside the P0 budget (< 50 ms for parse + check + board).

## Assumptions

- The old `given` edge kind removed in b412cd2 is not revived by name; `svg.js` still tests for `given`, and that dead branch can go with this change.
- The playground's lineage lighting picks up the new edges with no code change.
