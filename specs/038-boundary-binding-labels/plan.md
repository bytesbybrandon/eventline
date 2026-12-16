# Implementation Plan: Show each command's boundary binding on the board

**Branch**: `fix/boundary-binding-labels-67` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

The board keeps every declaration's boundary binding on its command group and decides, per boundary group, whether the bindings differ.
`commandGroups` in `lib/diagram/board.js` gains a `bindings` list: each distinct binding (boundary name plus squashed `args`) in source order of first appearance, across every declaration of the name; `boundary` keeps its meaning (the first declaration that names one), so group placement does not move.
`boundaryGroups` counts, per group, the distinct bindings of its member cards to that group's boundary; with more than one, it labels the group with the boundary name alone.
A new step `bindingSubs`, run after `placeRepeats` and inside `boundaryGroups`'s pass, appends ` · in <bindings>` to the sub-label of each card that FR-005 selects, capped at 60 characters by whole bindings.
Because it runs after the repeats are placed, a repeat's sub-label is computed from the sub-label without the binding, as FR-005 requires.
SVG, Mermaid and DOT already draw a command's sub-label, and the SVG box grows to fit it (`boxSize` in `lib/diagram/geometry.js`), so no exporter changes.
`docs/LANGUAGE.md` ("Primitive 4: Boundaries") describes the drawing; the site is rebuilt.
The version is not bumped, and the PR body carries the release note.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`, with a new `test/boundary-bindings.test.js`; the guarantee goldens, `test/diagram.test.js`, `test/links.test.js`, `test/repeated-commands.test.js`, `test/board-crossings.test.js` and `test/docs-examples.test.js` must pass unchanged; `test/site.test.js` checks the bundle budget.
**Target Platform**: Node CLI and the browser bundle.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0 edit loop under 50 ms at 30 kB. Bindings add one array per command group (a handful of entries); the group pass stays one loop over the commands; the sub-label step is one loop over the cards.
**Constraints**: `lib/` stays pure; docs use one sentence per line and no em dashes; `site/eventline.js` at or under 60,000 bytes gzip.
**Scale/Scope**: two board functions changed, one helper added, one docs section, one test file.

### Bench before (origin/main at 80ed5ab, this machine)

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.55      0.41      1.70      1.89      1.13
10x        26019    1.70      1.68      14.37     12.14     6.19
50x        132419   7.63      9.13      164.26    143.26    48.98
50x+@link  132501   5.88      12.67     153.89    134.66    44.01
50x+@board 132501   4.90      16.57     124.45    128.95    41.84
50x-shared 131177   5.45      7.86      58.26     56.07     199.17
site/eventline.js: 171.5 kB raw, 53.4 kB gzip
```

The P0 number is the 10x loop column, 12.14 ms, under the 50 ms budget.
The exact gzip size of `site/eventline.js` on main is 53,351 bytes, measured with `zlib.gzipSync` of the whole file.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | board changes are pure functions of the parsed model | pass |
| II. Model is the source of truth | the board shows every binding the model states, and no group label claims a binding a member does not state | pass |
| III. One implementation | site bundle rebuilt with `node scripts/build-site.js`; the playground uses the same board | pass |
| IV. Performance | P0 board path; budget blocks of `commandGroups` and `boundaryGroups` updated, the new helper gets one; bench before and after; bundle at or under 60,000 bytes | pass |
| V. Generated docs | no rule changes, so `docs/RULES.md` is untouched; docs one sentence per line, no em dashes | pass |
| VI. Verified changes | `npm test`, site build, bench; no golden changes expected (research R5) | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/038-boundary-binding-labels/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/diagram/board.js               # commandGroups keeps bindings; boundaryGroups labels by name when bindings differ; bindingSubs appends the binding to selected cards' sub-labels
docs/LANGUAGE.md                   # "Primitive 4: Boundaries": how the board draws differing bindings
test/boundary-bindings.test.js     # new
site/eventline.js                  # rebuilt
```

**Structure Decision**: both losses happen in the board (the group label in `boundaryGroups`, the shared command's second binding in `commandGroups`), and every exporter already draws the sub-label, so the change stays in `lib/diagram/board.js`.

## Complexity Tracking

`commandGroups` is already over its CC budget on main (12 against 8).
The binding is gathered in a one-line helper called from it, so its CC does not rise.
