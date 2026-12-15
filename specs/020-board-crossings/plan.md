# Implementation Plan: Board arrows touch only their two ends, and arrow labels sit clear of arrows and boxes

**Branch**: `feat/board-crossings-102` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

## Summary

The board's drawing splits in two.
A new pure module, `lib/diagram/geometry.js`, turns a board (unchanged columns and rows from `buildBoard`) into pixels: `boardGeometry(board)` returns every box, note line, bracket, arrow path and arrow label.
`renderBoard` keeps only the SVG writing and draws from that geometry.
Geometry runs in four passes, each its own function with a budget block:

1. `gridOf(board)`: the board as an index grid. Slots are the rows of all lanes, top to bottom; channel k lies above slot k; gap c lies left of column c. Brackets become index ranges of columns and slots.
2. `routeEdges(board, grid)`: each arrow's route as a list of runs in index space (a side stub, a gap track, a channel track), chosen by the rules of FR-003, with the channel fallback checked against brackets in index space. Arrows with a label also get their label's run.
3. `assignTracks(routes, grid)`: orders the tracks in every gap and channel, gives each arrow its own track, gives each labelled channel run its label row, and spreads entry and exit points on each box side; this fixes how wide each gap and how tall each channel must be (FR-004).
4. `toPixels(board, grid, routes, tracks)`: column x and slot y from today's sizes plus the growth from pass 3; box outlines, note lines (moved 20 px in under a `tree` line, FR-011), bracket outlines and labels, arrow paths of straight runs, and label boxes, sliding each label to its first free place and widening a column or gap when none is free (FR-002).

`boardEdge` and its curves go away for the board; `edgePath` and `edgeSvg` stay for `renderGraph` (FR-012).
A new test, `test/board-crossings.test.js`, calls `boardGeometry` on the issue's model, every example and every guarantee model under all four rule sets with `showUnused` true and false, and checks FR-001 and FR-002 with the same rectangle and segment tests as `specs/020-board-crossings/probe.js`.
One assertion in `test/diagram.test.js` changes on purpose (FR-013).
The site is rebuilt; the guarantee goldens do not change.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; new `test/board-crossings.test.js`; `test/diagram.test.js`, `test/guarantee.test.js` (must stay green with no golden change), `test/site.test.js`.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0, parse + check + board under 50 ms at 30 kB. Baseline on main (`node scripts/bench.js`, 2026-12-15): board 0.83 ms at 2.6 kB, 8.17 ms at 26 kB, 84.56 ms at 131 kB; edit loop 6.87 ms at 26 kB. Routing is O(E·(G + C)) for E arrows over G gaps and C channels in the worst case of the channel fallback, O(E) per pass otherwise; label sliding is O(L·(V + B + L)) for L labels against V vertical runs and B boxes in their channel, bounded by indexing obstacles per channel.
**Constraints**: `lib/` stays pure, and `geometry.js` is on the `lib/index.js` path; docs one sentence per line, no em dashes; no version bump (release note in the PR body, minor: board arrows are routed around boxes).
**Scale/Scope**: one new library file, one changed library file (`svg.js`), one doc, two test files, the rebuilt bundle and site image.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `geometry.js` and `svg.js` are pure, no I/O | pass |
| II. The Model Is the Only Source of Truth | arrows stop drawing links the model does not state (a line through a third box); nothing new is drawn | pass |
| III. One Implementation, Browser and CLI | the bundle is rebuilt from the same code | pass |
| IV. Performance Is Part of Correctness | P0 functions touched; bench before and after in the PR; each pass has a budget block | pass, with bench |
| V. Rules and Docs Are Generated | no rule changes; site rebuilt by script; the docs-steward refresh is deferred to #97 by the owner | pass, deferral recorded |
| VI. Verified Changes, Public by Default | the crossing test is written first and fails on main; goldens untouched | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/020-board-crossings/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── probe.js
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/diagram/geometry.js     # new: boardGeometry and its four passes (gridOf, routeEdges, assignTracks, toPixels) and the label placer
lib/diagram/svg.js          # renderBoard draws from boardGeometry; boardEdge and returnPath leave the board path; nodeSize, noteLines and textW shared with geometry.js; edgePath and edgeSvg unchanged
docs/ARCHITECTURE.md        # board section: how arrows avoid boxes, notes and brackets, and where labels sit
test/board-crossings.test.js  # new: FR-001 and FR-002 on every named model, rule set and showUnused value, plus a deliberate-regression check
test/diagram.test.js        # the item-added to closeCart curve assertion becomes a routed path (FR-013)
site/eventline.js, site board image   # rebuilt with node scripts/build-site.js
```

**Structure Decision**: the geometry lives in its own module, not in `svg.js`, so the test reads exactly what `renderBoard` draws (FR-005), and so `renderBoard` sheds its layout code instead of growing past its CC budget.
`svg.js` exports `nodeSize`, `noteLines` and `textW` to it, or they move to `geometry.js` and `svg.js` imports them; the plan takes the second, since geometry owns sizes.

## Complexity Tracking

`renderBoard` is over its CC budget today (21 against 8).
Moving column, lane and box geometry into `toPixels` and arrow drawing into a loop over prepared paths should bring it under its current measure; its budget comment records the new value.
Routing is the one genuinely new algorithm; it is kept to fixed route shapes (FR-003) with a nearest-channel fallback rather than a general path search, which keeps it O(E) on ordinary boards and testable by shape.

## Open decisions for plan review

Building the routes against the measured detail shows two places where the approved spec contradicts itself, and three choices the spec makes that are visible on the board.
The plan assumes the recommended option for each and changes the spec when the owner answers.

- D1: An actor's arrow into its own command crosses the command's boundary bracket label. The bracket label sits 5 px above the bracket's top edge, starting 8 px in, exactly where the straight actor arrow (FR-003, 24 px in) runs; on main this is 32 of the 37 bracket-label hits (8 under each rule set), including the only one on `stray`. The actor arrow's trigger label, beside that run, lands in the same band.
  - (A, recommended) The bracket label keeps its place above the top edge but slides right, like an arrow label, past any vertical run through its band; it takes its own label row, so a trigger label beside the run sits on another row. Example: `Invoice(invoiceId)` starts just right of the `openInvoice` actor arrow.
  - (B) The bracket label moves below the bracket's bottom edge. Clear of actor arrows, but the name of a group is no longer at its top.
  - (C) The bracket label moves inside the top-left corner, and the bracket's top pad grows by one label row; the actor arrow still crosses that row, so it also needs (A)'s slide.
- D2: A `decides` return arrow between a command and its own event, both inside a bracket, runs 10 px right of the column, which is outside today's 9 px bracket pad, so it crosses the bracket twice where FR-001 allows none (`payment-captured -> ingestCharge` in `InvoicePayment`).
  - (A, recommended) A bracket's outline encloses its members and every run of an arrow whose two ends both lie inside it, so the right pad grows past the return run's track (track + 8 px).
  - (B) The return run moves inside today's pad (6 px from the column), squeezed between the box and the outline, with no room for a second track.
  - (C) The return arrow moves to the left side; it then meets the `tree` line and the notes.
- D3 (confirm): the bracket rule in FR-001 counts any box whose centre lies inside a bracket as inside, member or not, because a bracket spans its members' columns and can hold other boxes. An arrow from outside to such a box crosses the outline once.
- D4 (confirm): FR-011 moves the notes under a command with its own events 20 px right, clear of its `tree` line; 96 of the 101 arrow-through-note hits on main are `tree` lines through their own command's notes.
- D5 (confirm): FR-003 moves an actor's arrow into its own command from the box centres to 24 px in from the column's left edge, so it is a straight line clear of the boxes' rounded corners, the label rows and the routed runs at the centre.

## Risks

- Some board may have no channel that keeps FR-001 for an arrow (a bracket that spans every channel between the ends). The router then keeps the first channel, and the crossing test names the arrow; the first build task is a spike that routes every named model and counts such cases (R4); if any remain, the rule goes back to the owner before the rest is built.
- Label sliding can widen columns noticeably on dense boards (`forms`, `twitter-pure`); the PR records each example's size before and after.
- The board image on the site and any saved SVGs change shape; that is the point of the issue.
