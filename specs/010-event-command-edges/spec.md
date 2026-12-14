# Feature Specification: Draw event to command edges for on [...] reads

**Feature Directory**: `specs/010-event-command-edges`

**Created**: 2026-12-14

**Status**: Draft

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

1. **Given** a plain fact, **When** the board is drawn, **Then** its edge label is as decided in FR-004.
2. **Given** a `*` fact, a windowed fact and an aliased fact, **When** the board is drawn, **Then** each edge label is as decided in FR-004.

---

### User Story 3 - See the same reads in Mermaid, DOT and the system diagrams (Priority: P3)

A modeler exports the event model as Mermaid or DOT, or opens the data flow and containers diagrams.
The reads of `on [...]` show there as decided in FR-007.

**Why this priority**: today Mermaid and DOT drop the `checks` note entirely, so an exported event model loses what commands decide from.

**Independent Test**: Run `diagram eventmodel -f mermaid` and `-f dot` on `examples/rate-limiter.dsl` and look for the edges.

**Acceptance Scenarios**:

1. **Given** a model with `on [...]` facts, **When** it exports as Mermaid or DOT, **Then** the edges appear in a style that differs from the read model read.

---

### Edge Cases

- A fact nobody records (`(assumed)` or `(declared)`) has no event box today; see FR-003.
- A command reads an event it records itself, such as `username-claimed*` under `claimUsername`: the event box hangs directly under the command; see FR-005.
- A command reads an event that a later command or a policy records, so the event box sits right of the command; see FR-005.
- The same event appears twice in one `on [...]` list, or with and without `*`: one edge per event and command pair, as `addEdge` already dedupes by key.
- A command that a policy calls but nobody declared (`not modeled`) has no `on [...]` and gets no edges.
- `showUnused: false` drops unused read models; it never drops events a command reads, because reading counts as using.
- Command column order already uses `on [...]` facts and does not change.

## Clarifications

### Session 2026-12-14

[NEEDS CLARIFICATION: Q1 to Q5 below are open for the owner.]

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The board MUST add one edge from `evt:<name>` to `cmd:<command>` for each distinct event a command names in `on [...]` that has an event box, with a new edge kind (working name `decides`), so the board graph, the SVG and `data-from` / `data-to` all carry it.
- **FR-002**: The edge MUST be drawn in a style distinct from the dashed read model read and from the solid trigger and emit arrows, and the SVG legend MUST name it. [NEEDS CLARIFICATION: Q1 which style and legend text.]
- **FR-003**: [NEEDS CLARIFICATION: Q2 whether the `checks ...` note stays, shortens to the facts that have no box, or goes, and how facts nobody records are shown.]
- **FR-004**: Each edge MUST carry a label that tells a `*` fact, a windowed fact and an aliased fact apart from a plain fact. [NEEDS CLARIFICATION: Q3 the label wording.]
- **FR-005**: An event that sits right of its command, or directly under it because the command records it, MUST be handled as decided. [NEEDS CLARIFICATION: Q4 loop back, skip, or keep in the note.]
- **FR-006**: `docs/ARCHITECTURE.md` MUST replace "No edge runs from an event into a command or a processor" with the new rule; processors still get no edge from an event, since #104 covers automations and implied read models.
- **FR-007**: [NEEDS CLARIFICATION: Q5 how the Mermaid and DOT event model exports, the data flow diagram and the containers diagram show these reads.]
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

- **SC-001**: For `examples/rate-limiter.dsl`, the board has a "decides from" edge from `user-auth-succeeded` to `makeRequest` and one handled per FR-005 for `request-logged`.
- **SC-002**: For the twitter example, `likeTweet` keeps showing that `tweet-exists` is assumed, per FR-003.
- **SC-003**: All existing tests pass after the intended updates to `test/diagram.test.js` checks-note assertions and the regenerated guarantee goldens.
- **SC-004**: Board build time for the 30 kB bench model stays inside the P0 budget (< 50 ms for parse + check + board).

## Assumptions

- The old `given` edge kind removed in b412cd2 is not revived by name; `svg.js` still tests for `given`, and that dead branch can go with this change.
- The playground's lineage lighting picks up the new edges with no code change.

## Open questions for the owner

### Q1. Edge style and legend

- **A (recommended)**: dotted line (`stroke-dasharray="1.5 3"`), solid arrowhead; legend text "dotted arrow = decides from (on [...])" after the existing "dashed arrow = read model read". Dotted vs dashed is the closest visual cousin to a read while staying distinct, and DOT has `style=dotted` natively.
- **B**: solid line in the accent colour (the event yellow), so the arrow reads as "comes from an event".
- **C**: dashed like a read model read, told apart only by a "decides from" label on each edge.

### Q2. The `checks ...` note

- **A (recommended)**: shorten it to the facts that have no event box, `checks stock-reserved (assumed)`, and drop it when every fact has an edge. Keeps the One rule bullet that facts nobody emits are a note, not a node.
- **B**: drop the note and draw every unrecorded fact as an assumed or declared event box, as a policy trigger already is. One mechanism, but more boxes, and the One rule bullet changes.
- **C**: keep the note as it is, beside the edges. No information lost, but every fact is shown twice.

### Q3. Labels for `*`, windowed and aliased facts

- **A (recommended)**: mirror the source, joined with ", ": plain fact no label; `*`; `*, window 60s`; alias adds `as recent`. Example: `*, window 60s, as recent`. Matches the `*` the note shows today and what the modeler typed.
- **B**: words, like the read model label's "may be empty": plain no label; `*` as `all, may be none`; window as `last 60s`; alias as `as recent`.
- **C**: label only the window and alias; mark a `*` fact by style instead (for example a hollow arrowhead).

### Q4. An event right of the command, or under it

- **A (recommended)**: draw every edge. One to the right loops back, as a `from [...]` read to a read model on the right already does; the command's own event under it gets a short return arrow on the box's right side. The own-event case is the absence-check pattern #82 and #89 teach, so hiding it hides the point.
- **B**: draw only edges from events to the left; events to the right or owned by the command stay in the `checks` note. Old `given` edges skipped owned events this way.
- **C**: draw left and right edges, skip only the command's own events and keep those in the note.

### Q5. Other diagrams and Mermaid / DOT

- **A (recommended)**: Mermaid and DOT event model exports get the edges; DOT as `style=dotted`, Mermaid as `-.->` with a `linkStyle` dash pattern so it differs from reads (Mermaid has one dotted arrow kind). Data flow already draws an unlabelled dashed `Event log -> command` edge for any `on [...]`; label it with the events (as the log to read model edge is). Containers unchanged.
- **B**: as A, and containers also draw `Event store -> Command API` labelled "decides from" when any command reads events.
- **C**: board only; exports and system diagrams in a follow-up.
