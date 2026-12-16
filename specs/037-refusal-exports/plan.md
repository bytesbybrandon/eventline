# Implementation Plan: Show which guard produces each refusal in every board export

**Branch**: `fix/refusal-exports-64` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

The board stops writing `rejects A, B` into a command box's `notes` and instead gives the box a `refusals` field, an array of lines such as `rejects INVALID if bad`, present only when the box has refusals.
A small pure helper gathers, for each code in branch order, the full guard texts that produce it and whether the default route does, then writes each line with #63's `routeText` using the prefix `rejects <CODE> if `, guard clip 24 and line cap 60; a default-only code gives `rejects <CODE>`.
`routeText` is fixed so it writes ` · …` only when it dropped a guard; with today's prefixes that branch is never reached, so no event condition or arrow label changes.
The SVG layout reads the lines through `noteLines` in `lib/diagram/geometry.js`, after the `translates from` and `checks` lines, so heights, column widths and label obstacles count them.
`boardToGraph` copies `refusals` onto the command node, and `toMermaid` and `toDot` append each line after the sub-label with the sub-label's escaping.
Four goldens are regenerated, `docs/LANGUAGE.md` gains a short paragraph, two test files change their `rejects` assertions, a new test file covers the issue, and the site is rebuilt.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; new `test/refusal-exports.test.js`; updated `test/syntax.test.js` and `test/append-condition.test.js`; goldens in `test/guarantee.test.js`.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0, board under 50 ms at 30 kB; the gathering is O(β) per command box, the same order as today's `rejectsOf`.
**Constraints**: `lib/` stays pure; bundle at or under 60,000 bytes gzip (53,351 bytes today); docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: three source files, one doc paragraph, three test files, four goldens, the rebuilt site.

## Bench before

`node scripts/bench.js` on this branch at the merge base 80ed5ab, 2026-12-16:

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.71      0.53      2.14      2.38      1.21
10x        26019    1.78      1.65      18.03     14.90     9.10
50x        132419   8.66      11.80     160.01    137.97    46.79
50x+@link  132501   6.43      10.76     128.79    125.52    47.50
50x+@board 132501   5.93      17.60     119.00    131.02    48.31
50x-shared 131177   4.78      7.23      51.32     66.52     177.85
site/eventline.js: 171.5 kB raw, 53.4 kB gzip
```

`zlib.gzipSync` of the whole `site/eventline.js`: 53,351 bytes.
The after table is run the same way at the end of implementation, and both go in the PR.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | changes live in `lib/diagram/board.js`, `geometry.js` and `export.js` and touch no files | pass |
| II. Model is the source of truth | every guard the model states for a refusal is drawn; nothing is drawn the model does not state; refusals never become events | pass |
| III. One implementation | board, SVG, Mermaid and DOT all read the one `refusals` field; site rebuilt | pass |
| IV. Performance | P0 changes (`routeText`, `layoutBoard` path, `boardToGraph`, `toMermaid`, `toDot`, `noteLines`) with bench before and after and budget blocks updated; same complexity order; bundle grows by a few hundred bytes | pass |
| V. Generated docs | no rule changes; one paragraph in `docs/LANGUAGE.md`, one sentence per line, no em dashes; no new docs file | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, bench tables in the PR | pass |

After design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/037-refusal-exports/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/diagram/board.js          # refusalsOf replaces rejectsOf; commandNotes drops rejects; refusals field on command boxes; routeText cut-mark fix; boardToGraph copies refusals; budget blocks
lib/diagram/geometry.js       # noteLines puts refusals after translates from and checks lines
lib/diagram/export.js         # toMermaid and toDot append refusal lines after the sub-label
test/refusal-exports.test.js  # issue model in board, SVG, Mermaid, DOT; guarded event branch; one code two guards; default refusal; shared box across actors; caps and cut mark; clipped-equal guards; no-refusal model unchanged; no refusals on repeat boxes
test/syntax.test.js           # rejects note assertion moves to refusals, notes []
test/append-condition.test.js # rejects note assertions move to refusals, notes keep other lines
test/fixtures/guarantee/example-billing.json        # regenerated on purpose
test/fixtures/guarantee/example-swipe-right.json    # regenerated on purpose
test/fixtures/guarantee/example-username.json       # regenerated on purpose
test/fixtures/guarantee/forms.json                  # regenerated on purpose
docs/LANGUAGE.md              # how a refusal and its guard are drawn, after "reject CODE refuses the command and records nothing"
site/                         # rebuilt by node scripts/build-site.js
```

**Structure Decision**: the refusal lines are built in `lib/diagram/board.js` next to `commandNotes`, because the board is the one place all four formats read; geometry and the exporters only read the field.

## Complexity Tracking

None.
