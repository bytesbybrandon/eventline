# Implementation Plan: Describe read-your-own-writes with positions

**Branch**: `feat/read-your-writes-88` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

## Summary

`parseCommand` takes `@position` out of a command's annotations with a new `positionFrom`, beside #87's `returnsFrom`, and stores `position: true`, present only when written.
`parseView` takes `@awaits(...)` out of a read model's annotations with a new `awaitsFrom`, which checks every form of FR-006 against the annotation's non-enumerable `raw` text from #87, and stores `awaits` as a list of names.
`lib/model.js` gains four pure helpers: `Model.recordedEvents(cmd)` (the events a line can record, #87's exclusion of refusing branches), `Model.returnsPosition(cmd)`, `Model.responseText(cmd, alternatives)` and `Model.showsReturns(model)`; `Model.responseOf` adds `position: true` as FR-014 says.
#87's `unknownReturns` is changed to read `Model.recordedEvents`, so the two rule groups share one definition of "what a line records".
Two core rules join `lib/rules/core.js` as one `awaitIssues` group: `unknown-await` at error and `unrelated-await` at warn, both in `references`, reported on the read model's line.
The board's command grouping builds the `returns` note through `Model.responseText`, and `viewNotes` adds `awaits ...` as a read model's last note.
`commands` and `triggers` decide the `returns` column with `Model.showsReturns` in both `run()` and `rows()`, fill it with `Model.responseText`, and `triggers` adds an `awaits` column when some read model has `awaits`; `triggers` `rows()` is split to meet its complexity target.
`parse -f json` carries `position` and `awaits` with no command change, because it serializes commands and read models as parsed.
Models with neither annotation print what they print today, except the `rules` output and `docs/RULES.md`, which gain the two rules.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; a new `test/read-your-writes.test.js`, plus the rules catalogue test, the API test if it lists `responseOf` answers, the docs examples test and the CLI command tests.
**Target Platform**: Node CLI; the parser, model, rules and diagrams are also bundled as `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: parse, check and one board render under 50 ms at 30 kB. `awaitIssues` builds a name-to-lines map once, O(c), and checks each wait in O(lines · (β·m) + s) for its command's lines and the read model's sources; a model with no `@awaits` pays one pass over the read models. A command with no `@position` pays one property test in `responseOf`, the board and the listings.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; `site/eventline.js` at or under 60 kB gzip (57.6 kB before).
**Scale/Scope**: parser, model, core rules, catalogue, board, two CLI commands, five docs, one new test file, regenerated rules doc, rebuilt site bundle; no guarantee golden changes.

## Bench before (2026-12-15, `node scripts/bench.js` on `origin/main` f667c8d)

```text
scale      bytes    parse ms  check ms  board ms  loop ms
1x         2646     0.62      0.46      1.70      1.40
10x        25857    1.83      1.65      14.47     11.37
50x        131177   6.21      10.34     154.39    161.30
50x+@link  131259   10.88     21.27     137.87    144.76
50x+@board 131259   7.11      83.49     140.82    129.70
site/eventline.js: 211.2 kB raw, 57.6 kB gzip
```

P0 functions this plan touches: `parseCommand`, `parseView`, the new `positionFrom` and `awaitsFrom` (`lib/parser.js`); `Model.responseOf` and the new model helpers (`lib/model.js`, P0 because the rules and board call them); core `check`, `unknownReturns` and the new `awaitIssues` (`lib/rules/core.js`); `commandGroups` and `viewNotes` (`lib/diagram/board.js`).
The bench is run again after the change, and both tables go in the PR.

## Splitting `triggers` `rows()`

Today `rows()` in `lib/commands/triggers.js` measures cyclomatic complexity 15 against a P1 target of 12; most of it is the eight `|| ''` defaults, four per loop.
It is split into three functions:

- `cells(t)`: the shared `{ trigger, part, type, route }` of one trigger, with the `|| ''` defaults written once (CC 5).
- `commandRows(model, cols)` and `viewRows(model, cols)`: one loop each, spreading `cells(t)` and adding `actor`, `reaches` and, when `cols` asks for them, `returns` (`Model.responseText(c)` or `''`) and `awaits` (`v.awaits.join(', ')` or `''`) (CC 4 or less each).
- `rows(model)` concatenates them (CC 1); a new exported `columns(model)` builds the column list from `Model.showsReturns(model)` and `model.views.some((v) => v.awaits)`, and both `rows()` and `run()` read it, so the condition is written once.

The budget comments of each function are updated with measured values.
`commands.js` `run()` reads `Model.showsReturns(model)` for its column list and its rows.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | parser, model, rules and diagrams stay free of file and network access | pass |
| II. Model is the source of truth | the board and listings show only a written `@position` or `@awaits`; a command whose branches all refuse still shows its written `@position`, as the owner decided | pass |
| III. One implementation | `Model.recordedEvents` is the one "what a line records" for `unknown-return`, `unknown-await` and `unrelated-await`; `Model.responseText` is the one text for the board note and both columns; `Model.showsReturns` is the one column test; site rebuilt | pass |
| IV. Performance | P0 functions touched listed above; budget blocks updated; bench before above and after in the PR | pass |
| V. Generated docs | both rules in `lib/rules/catalogue.js`; `docs/RULES.md` regenerated; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `node scripts/bench.js` | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/023-read-your-writes/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/read-your-writes.md
```

### Source Code (repository root)

```text
lib/parser.js                 # positionFrom in parseCommand; awaitsFrom in parseView, both with their parse errors
lib/model.js                  # recordedEvents, returnsPosition, responseText, showsReturns; responseOf adds position
lib/rules/core.js             # awaitIssues (unknown-await, unrelated-await); unknownReturns reads Model.recordedEvents; check calls awaitIssues
lib/rules/catalogue.js        # two new rules
lib/diagram/board.js          # commandGroups returns note through responseText; viewNotes adds the awaits note last
lib/commands/triggers.js      # split rows(); columns(model); returns column on showsReturns; awaits column
lib/commands/commands.js      # returns column on showsReturns, filled by responseText
docs/LANGUAGE.md              # Read your own writes part after Responses; grammar; Notes and annotations line
docs/GLOSSARY.md              # Position entry; @strong sentence in Freshness Policy
docs/EVENT-MODELING.md        # one line on read-your-own-writes
EVENTLINE-AXI.md              # awaits column of triggers; position in the returns column
docs/RULES.md                 # regenerated
test/read-your-writes.test.js # parse, parse errors, JSON, responseOf, rules and counts, board notes, columns, unchanged outputs, highlighter
site/eventline.js             # rebuilt
```

**Structure Decision**: the helpers live in `lib/model.js` beside `responseOf` and `returnsText`, because the rules, the board and both listings need the same answers.
Both rules live in `lib/rules/core.js` as one `awaitIssues` group beside `returnIssues`, reported on the read model's line because the wait is written there.
The parser takes `@position` and `@awaits` out of `annotations`, as #87 takes `returns`, so no output carries them twice.

## Complexity Tracking

`triggers` `rows()` is over its target today; this plan splits it (see above) rather than adding to it.
