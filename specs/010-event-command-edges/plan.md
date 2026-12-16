# Implementation Plan: Draw event to command edges for on [...] reads

**Branch**: `feat/event-command-edges-103` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

`layoutBoard` gains a phase, `placeDecides`, that runs after `placePolicies`.
For each command it groups the `on [...]` facts by event name, adds one `decides` edge from each event that has a box, with the labels joined by "; ", and rebuilds the command's `checks` list and note from the facts that have no box.
`placeCommands` stops building the checks part of the note.
`renderBoard` draws `decides` edges dotted: the generic forward or back-loop path by column, and a short return arrow on the right side for the command's own event; the legend adds a second line entry and the width grows to fit it.
`boardToGraph` maps `decides` to style `dotted`; `toDot` writes `style=dotted`, and `toMermaid` writes `-.->` plus one `linkStyle` line for the dotted edges.
The data flow diagram labels its `Event log -> command` edge with the events read.
`docs/ARCHITECTURE.md` gets the three new lines, the dead `given` branch in `svg.js` goes, goldens are regenerated on purpose and the site is rebuilt.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (`test/diagram.test.js`, `test/guarantee.test.js`, `test/site.test.js`, playground tests run through `node:vm`).
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0, parse + check + board under 50 ms at 30 kB; the new phase is O(c·o) for c commands and o facts each.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; no version bump (release note in the PR body, minor: a new edge kind and style in diagram output).
**Scale/Scope**: four source files, one site file checked, one doc, three test files, goldens, the rebuilt site.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | all changes in `lib/diagram/` are pure | pass |
| II. The Model Is the Only Source of Truth | edges drawn only for facts the model states; facts with no box stay a note | pass |
| III. One Implementation, Browser and CLI | the bundle is rebuilt from the same code | pass |
| IV. Performance Is Part of Correctness | P0 functions touched; bench before and after in the PR | pass, with bench |
| V. Rules and Docs Are Generated | no rule changes; site rebuilt by script | pass |
| VI. Verified Changes, Public by Default | tests first, goldens regenerated on purpose and explained | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/010-event-command-edges/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/edges.md
```

### Source Code (repository root)

```text
lib/diagram/board.js        # placeDecides phase after placePolicies; decideLabel; placeCommands drops checks from notes; boardToGraph maps decides to dotted
lib/diagram/svg.js          # decides drawing (forward, back-loop, own-event return); legend entry and width; drop the dead given branch
lib/diagram/export.js       # toMermaid -.-> plus linkStyle for dotted; toDot style=dotted
lib/diagram/system.js       # dataflow Event log -> command label lists the events read
site/playground.js          # traceBoard: no code change expected; covered by a test
docs/ARCHITECTURE.md        # One rule bullet, board bullet and its continuation
test/diagram.test.js        # new edges, labels, notes, legend, exports, dataflow; updated checks-note tests
test/fixtures/guarantee/*.json  # regenerated with UPDATE_GOLDENS=1
site/                       # rebuilt with node scripts/build-site.js
```

**Structure Decision**: the edges and notes live in one new board phase, because the event boxes are only final after policies are placed.

## Complexity Tracking

`toMermaid` is already over its CC budget (19 against 8).
The `linkStyle` line adds one branch; the plan keeps it as one collected list and one `push`, and records the new CC in its budget comment rather than restructuring the function in this change.
