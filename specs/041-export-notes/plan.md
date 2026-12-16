# Implementation Plan: Carry box notes into Mermaid and DOT, and escape Mermaid labels

**Branch**: `fix/export-notes-145` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

A new pure helper `noteOrder(n)` in `lib/diagram/board.js` returns a board box's note and refusal lines in the SVG order: `translates from` and `checks` notes, then the refusal lines, then the remaining notes.
`noteLines` in `lib/diagram/geometry.js` reads its lines from `noteOrder` instead of splicing them itself, so the SVG keeps exactly today's order and wrap.
`boardToGraph` sets the graph node's `notes` to `noteOrder(n)` when it is non-empty, in place of the `refusals` copy #64 added, so the exporters read one ordered list.
`toMermaid` and `toDot` write each `notes` line after the sub-label, exactly where they write refusal lines today; a box with no notes and no refusals gets no `notes` field and the same output as today.
`ql` in `lib/diagram/export.js` writes `<`, `>` and `&` as `#60;`, `#62;` and `#38;` after its existing `#` to `#35;` step and before `"` to `#quot;`; every Mermaid label already goes through `ql`, and `<br/>`, `<i>` and click hrefs do not.
The board, SVG and the guarantee goldens do not change; one existing test flips on purpose, a new test file covers both issues, `docs/LANGUAGE.md` gains two sentences, and the site is rebuilt.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; new `test/export-notes.test.js`; updated `test/append-condition.test.js:118`; goldens in `test/guarantee.test.js` stay byte-identical.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0, board under 50 ms at 30 kB; `noteOrder` is O(notes) per box, a handful, and `ql` adds three linear `replace` passes per label.
**Constraints**: `lib/` stays pure; bundle at or under 60,000 bytes gzip (54,703 bytes today); docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: three source files, one doc paragraph, two test files, the rebuilt site; no golden.

## Bench before

`node scripts/bench.js` run three times on this branch at the merge base 910ae31 (eventline-axi 1.20.0), 2026-12-16; each cell is the median of the three runs:

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.67      0.50      2.09      2.08      1.18
10x        26019    1.71      1.78      16.73     13.65     7.02
50x        132419   7.59      9.82      148.79    132.27    50.17
50x+@link  132501   5.56      12.53     132.87    130.13    51.48
50x+@board 132501   5.47      17.40     128.93    133.70    48.84
50x-shared 131177   5.55      7.70      59.96     65.42     178.16
site/eventline.js: 176.1 kB raw, 54.7 kB gzip
```

`zlib.gzipSync` of the whole `site/eventline.js`: 54,703 bytes.
The after table is run the same way (three runs, medians) at the end of implementation, and both go in the PR.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | changes live in `lib/diagram/board.js`, `geometry.js` and `export.js` and touch no files | pass |
| II. Model is the source of truth | the exports gain only lines the board already draws from the model; nothing new is drawn | pass |
| III. One implementation | SVG and the text exports read one ordering helper, `noteOrder`; the site is rebuilt | pass |
| IV. Performance | P0 changes (`noteLines`, `boardToGraph`, `toMermaid`, `toDot`, `ql`) with bench before and after and budget blocks updated; same complexity order | pass |
| V. Generated docs | no rule changes; two sentences in `docs/LANGUAGE.md`, one sentence per line, no em dashes; no new docs file | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, bench tables and the Mermaid 11 renderer check in the PR | pass |

After design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/041-export-notes/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/diagram/board.js           # noteOrder helper; boardToGraph sets notes from noteOrder instead of copying refusals; budget block
lib/diagram/geometry.js        # noteLines iterates noteOrder(n); wrap of checks unchanged
lib/diagram/export.js          # ql escapes <, >, & as #60; #62; #38;; toMermaid and toDot write n.notes where they wrote n.refusals; budget blocks
test/export-notes.test.js      # every note kind on a command and a read model in Mermaid and DOT; FR-003 order with all five command line kinds; box with no notes unchanged; @note stays out; escaping of <, >, & in node, sub-label, note or refusal line, arrow and group labels in the event model and in containers; # and " still escaped once; click hrefs unchanged; DOT unchanged
test/append-condition.test.js  # line 118 now asserts Mermaid shows retry 3
docs/LANGUAGE.md               # after the refusal sentence: notes travel to Mermaid and DOT; @note does not
site/                          # rebuilt by node scripts/build-site.js
```

**Structure Decision**: the order lives in `board.js` beside the fields it orders, because `geometry.js` already requires `board.js` and the exporters stay generic over a graph node's `notes`.

## Complexity Tracking

None.
