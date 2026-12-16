# Research: board repeats

## R1: Where repeats are decided

- **Decision**: a new phase `placeRepeats(g)` called in `layoutBoard` after `placeDecides`, before the slices of commands and the boundary groups are built.
- **Rationale**: columns move until the last phase (`next()` inserts shift boxes), so backward arrows are only known at the end; slices and groups are built from member ids, which never include repeats.
- **Alternatives considered**: placing repeats as each arrow is added (later inserts can turn a forward arrow backward), and in `renderBoard` (the board graph, `pruneBoard` and `boardToGraph` would not know about them).

## R2: An insert that always shifts

- **Decision**: split the shifting part of `grid.next()` into `g.insert(at)`, which moves every box with `col >= at` and every taken cell one column right; `next()` calls it, and `placeRepeats` calls it directly.
- **Rationale**: `next(lane, col)` returns `col + 1` without inserting when that lane is free there, which would put a source-side repeat in the target's own column (reviewer CHK003).
- **Alternatives considered**: a second copy of the shifting loop (duplicate code).

## R3: Grouping and order

- **Decision**: collect the backward edges first, as a list in edge order. Group each by its anchor: the target for source-side edges, the source for target-side edges. For each group in order, read the anchor's live column, insert one column (at the target's column, or just right of the source), and put one repeat per distinct original in it with `g.put`, which stacks rows when two share a lane. Edges with the same original and anchor share one repeat.
- **Rationale**: an insert shifts every box from that column on by one, so the order of all columns is kept and an edge that was backward stays backward until it is rewired; after rewiring, a source-side repeat sits one column left of its target and a target-side repeat one column right of its source.
- **Exception**: a command's `emits` into an event another command owns puts the repeat in the event lane of the command's column with `indent: 26`, the hung event indent, so the arrow runs straight down.

## R4: Which end is repeated

- **Decision**: the target when the kind is `invokes` or `emits`, or the target is a processor; otherwise the source.
- **Rationale**: owner answers Q1 and Q2 and the spec review: always repeat the shared end. A processor is fed backward only when its worker box is shared.
- **Checked by the probes**: `invokesEarlier` (target `cmd:charge`), `cmdEmitsEarlierEvent` (target `evt:done`, under `cmd:b`), `assumedTriggerProjectsLeft` (source `view:V` for `reads`, source `evt:ping` for `projects`, target `cmd:a` for `invokes`), `sharedWorker` (target `pol:w`).

## R5: The look

- **Decision**: `shape()` is unchanged, so a repeat looks like its original (a command keeps its offset outline). A helper `repeatMark` draws `↻` at the box's bottom-right inside corner (x = x + w − 9, y = y + h − 8, clear of a read model's underline; font size 11; the accent ink on a filled event, else `t.soft`), and `nodeSize` widens a repeat by 24 px when its sub-label sets the width, as seen when rendering a probe. The sub-label comes from `repeatSub(original)`: `repeat`, or `repeat · <sub>` when the original is `assumed`, `declared`, `implied`, `planned` or `declared: false`.
- **Rationale**: owner decision at spec review; the top corners hold the link badges (right) and the playground's issue badge (left).
- **Width**: `nodeSize` measures the sub-label, so a long `repeat · declared · <context>` widens the box as today's sub-labels do.

## R6: Exports and links

- **Decision**: `boardToGraph` skips nodes with `repeatOf` and maps each edge end through `repeatOf`; `entryOf` filters `rep:` ids from the eventmodel entry.
- **Rationale**: owner answer Q7, and FR-006: `@link(to="eventmodel", node="rep:...")` must stay an unknown node.

## R7: The playground

- **Decision**: in `traceBoard`, `nodes` holds only originals (`.nd` without `data-of`), and `copies` maps an original id to its repeat elements. Every handler resolves an element to `el.dataset.of || el.dataset.id`. `show(id)` walks `up` and `down` from the original and each repeat id, lights all copies, builds "Fed by" and "Read by" as the union over copies, named by label once each, and adds " (repeat)" after the kind when the element pointed at is a repeat. `paintBadges` appends a clone of each original's issue badge to its copies.
- **Rationale**: owner answer Q9 and reviewer CHK004 and CHK008. Keeping `nodes` to originals leaves `pgSel`, `restoreSelection`, `focusIssue`, `nodeAtCaret` and `revealNode` unchanged, because they read `tracer.nodes`.
