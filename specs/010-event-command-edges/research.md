# Research: event to command edges

## R1: Where the edges are decided

- **Decision**: a new phase `placeDecides(g, h, cmds)` called in `layoutBoard` after `placePolicies`.
- **Rationale**: `placePolicies` calls `triggerEvent`, which can give an assumed or declared event a box; deciding earlier would leave such a fact in the note and miss its edge.
- **Alternatives considered**: deciding in `placeCommands` (too early, boxes missing) and in `pruneBoard` (only runs with `showUnused: false`).

## R2: One edge per event and command

- **Decision**: group a command's facts by name in a `Map`, collect each fact's label, keep the distinct non-empty labels in source order, join them with "; ", then call `addEdge` once.
- **Rationale**: `addEdge` dedupes on `from, to, kind, label`, so two facts with different labels would otherwise give two edges.

## R3: Labels

- **Decision**: `decideLabel(f)` joins with ", " the parts `*` (wildcard), `window <value>` (from `window:` in `args`), and `as <alias>`; freshness and `@optional` are not shown.
- **Rationale**: owner decision; mirrors the source; freshness and optional are read model concerns and would crowd the arrow.
- **Window parsing**: match `/(?:^|,)\s*window:\s*([^,]+)/` on `f.args` and trim; the value is shown as written.

## R4: SVG routes

- **Decision**: event column left of the command: the generic forward path; right: `edgePath(a, b, true, bump += 6)`, the generic back loop; same column (the command's own event): a new short path from the event's right edge, right 10 px, up to the command's right side at mid height.
- **Rationale**: reuses the existing paths; the read model read's vertical route would run through the event row. Crossing boxes stays with #102.
- **Dash**: `stroke-dasharray="1.5 3"` against the read's `5 4`.

## R5: Exports

- **Decision**: `boardToGraph` style `dotted`; DOT `style=dotted`; Mermaid `-.->` and one `linkStyle i,j stroke-dasharray:1.5 3` line after the edges, with indexes counted over edges actually written (edges with an unknown end are skipped and not counted).
- **Rationale**: Mermaid has one dotted arrow kind, already used by reads; `linkStyle` by index is the only per-edge styling it has.

## R6: Playground tracing

- **Decision**: no code change in `traceBoard`; it builds its walk from every `.ed` element's `data-from` and `data-to`, so the new edges join the lineage.
- **Check**: a test that a command's trace lights the event it decides from and the command that recorded it; the readout lists the event under "Fed by".
- **Risk**: a command reading its own event makes a two-node cycle; `walk` keeps a `seen` set, so it ends.

## R7: Data flow label

- **Decision**: label the existing `Event log -> command` edge with `short(names, 2)` of the distinct event names in `on [...]`, as the log to read model edge does with its sources.
