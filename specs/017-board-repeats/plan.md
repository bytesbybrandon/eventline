# Implementation Plan: Repeat a shared element on the board instead of drawing arrows backward in time

**Branch**: `feat/board-repeats-106` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

`layoutBoard` gains a last phase, `placeRepeats`, that runs after `placeDecides`.
It collects every edge whose source column is greater than its target column, groups them by the box a repeat sits beside (the target on the source side, the source on the target side), inserts one column per group with a new grid insert that always shifts, and puts one repeat node per original in that column, in the original's lane.
A command's `emits` into an event another command owns gets its repeat under the emitting command instead, with no new column.
Each backward edge then points at its repeat, so the edge count is unchanged.
`pruneBoard` drops a repeat whose arrows it dropped, and `boardToGraph` maps repeats back to their originals, so Mermaid and DOT do not change.
`renderBoard` draws a repeat with its original's shape, a `repeat` sub-label and a `↻` mark, adds `data-of`, leaves repeats out of the counts, adds the `↻` legend entry when needed, and stops drawing back loops.
`entryOf` in `links.js` leaves out repeat ids.
`traceBoard` in `site/playground.js` groups copies by `data-of` and keys every selection on the original; `paintBadges` paints copies.
Docs, comments, two goldens and two test assertions change on purpose.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (`test/diagram.test.js`, `test/guarantee.test.js`, `test/links.test.js`, `test/site.test.js`, `test/playground.test.js` through `node:vm`).
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0, parse + check + board under 50 ms at 30 kB; `placeRepeats` is O(E + R·N) for E edges, R inserted columns and N boxes (each insert shifts every later box, as `next()` already does).
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; no version bump (release note in the PR body, minor: the board draws repeats).
**Scale/Scope**: three library files, one site file, two docs, three test files, two goldens, the rebuilt bundle.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | all library changes are in `lib/diagram/` and pure | pass |
| II. The Model Is the Only Source of Truth | a repeat draws a stated element again, is marked, and is not counted; the One rule gains a bullet | pass |
| III. One Implementation, Browser and CLI | the bundle is rebuilt from the same code | pass |
| IV. Performance Is Part of Correctness | P0 functions touched; bench before and after in the PR | pass, with bench |
| V. Rules and Docs Are Generated | no rule changes; site rebuilt by script; docs-steward run | pass |
| VI. Verified Changes, Public by Default | tests first, goldens regenerated on purpose and explained | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/017-board-repeats/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/diagram/board.js        # grid.insert(at) shared with next(); placeRepeats phase; repeatSub; pruneBoard drops orphan repeats; boardToGraph maps repeats back; comments
lib/diagram/svg.js          # repeat mark, data-of, links via repeatOf, no DOM id; counts skip repeats; legend entry; boardEdge drops the back loop; renderBoard drops bump
lib/diagram/links.js        # entryOf leaves out rep: ids
site/playground.js          # traceBoard groups copies by data-of; readout; aria-label; paintBadges paints copies
docs/ARCHITECTURE.md        # One rule bullet and board bullet
EVENTLINE-AXI.md            # one sentence in "Order on the board"
test/diagram.test.js        # repeats, no-backward test, look, legend, counts, exports, prune; two updated assertions
test/links.test.js          # @link to a rep: id is unknown; linkIssues unchanged
test/playground.test.js     # copies light together, readout, selection keyed on the original, badges on copies
test/fixtures/guarantee/example-rate-limiter.json, forms.json   # regenerated with UPDATE_GOLDENS=1
site/eventline.js           # rebuilt with node scripts/build-site.js
```

**Structure Decision**: repeats are decided in one last phase, because only after every box and arrow is placed are the final columns, and so the backward arrows, known.

## Complexity Tracking

`renderBoard` is already over its CC budget (21 against 8).
The repeat mark and `data-of` go into a small helper, `repeatMark(n, g, t)`, and the links lookup uses `n.repeatOf || n.id`, so `renderBoard` gains no branch net of the removed bump counter; its budget comment records the measured CC.
