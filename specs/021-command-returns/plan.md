# Implementation Plan: Declare what a command returns to its caller

**Branch**: `feat/command-returns-87` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

## Summary

`parseAnnotations` keeps the text of each parenthesized annotation as written, on a non-enumerable `raw` property, so `@returns` can be checked before the general key-value parser splits, keys or unquotes it; no output changes, because JSON and deep comparisons skip non-enumerable properties.
`parseCommand` takes `@returns(...)` out of a command's annotations with a new `returnsFrom`, beside #85's `appendFrom` and `conflictFrom`, checks every form of FR-002 against the raw text, and stores `cmd.returns` as a list of `{ event }` and `{ shape, fields, event }`, present only when written.
A new pure helper in `lib/model.js`, `Model.responseOf(cmd, branch)`, answers what one branch returns: `{ reject }` for a refusing branch, `{ alternative, emission }` for the first alternative the branch records (its own list first, then `always`), or `null`.
`lib/index.js` exports it as `responseOf`, so a tool such as SliceRM can ask what a route returns on each branch, and User Story 2 is tested through it.
Two core rules join `lib/rules/core.js` as one `returnIssues` group: `unknown-return` at error (category `references`) and `unsourced-return-field` at warn (category `fields`), both checked per command line and both reading `Model.responseOf`.
The board's command grouping keeps one `returns` note per line, as #85 keeps one append note per line, and `commandNotes` adds it after the `append` notes, clipped to 40 characters after `returns `.
`triggers` and `commands` add a last `returns` column only when some command has `cmd.returns`, through one shared `Model.returnsText(cmd)` that the board note also uses.
`parse -f json` carries `returns` with no command change, because it serializes commands as parsed.
Models with no `@returns` print what they print today, except the `rules` output and `docs/RULES.md`, which gain the two rules.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; a new `test/command-returns.test.js`, plus the rules catalogue test, the API export test, the docs examples test and the CLI command tests for the new column.
**Target Platform**: Node CLI; the parser, model, rules and diagrams are also bundled as `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: parse, check and one board render under 50 ms at 30 kB; a command with no `@returns` pays one property test in the rules, the board and the two listings; a command with one pays O(β·(m + a)) for β branches, m emits per branch and a alternatives.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; `site/eventline.js` at or under 60 kB gzip.
**Scale/Scope**: parser, model, index, core rules, catalogue, board, two CLI commands, five docs, one new test file, regenerated rules doc, rebuilt site bundle; no guarantee golden changes.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | parser, model, rules, diagrams and the new `responseOf` export stay free of file and network access | pass |
| II. Model is the source of truth | the board and listings show only a written `@returns`; nothing is inferred for a command without one | pass |
| III. One implementation | `Model.responseOf` is the one answer for the rules, the API and the docs; `Model.returnsText` is the one text for the board note and both columns; site rebuilt | pass |
| IV. Performance | P0 functions touched (`parseAnnotations`, `parseCommand`, core `check`, `commandGroups`, `commandNotes`); budget blocks updated; bench before and after in the PR | pass |
| V. Generated docs | both rules in `lib/rules/catalogue.js`; `docs/RULES.md` regenerated; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `node scripts/bench.js` | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/021-command-returns/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/command-returns.md
```

### Source Code (repository root)

```text
lib/parser.js                 # parseAnnotations keeps raw text (non-enumerable); returnsFrom takes @returns out of a command's annotations, with its parse errors
lib/model.js                  # Model.responseOf(cmd, branch); Model.returnsText(cmd)
lib/index.js                  # exports responseOf
lib/rules/core.js             # returnIssues (unknown-return, unsourced-return-field)
lib/rules/catalogue.js        # two new rules
lib/diagram/board.js          # commandGroups keeps per-line returns notes; commandNotes adds them after append notes
lib/commands/triggers.js      # returns column when some command has one
lib/commands/commands.js      # returns column when some command has one
docs/LANGUAGE.md              # Responses part after Append conditions; grammar; Notes and annotations line
docs/GLOSSARY.md              # Response entry
docs/EVENT-MODELING.md        # one line on the write's own result
EVENTLINE-AXI.md              # returns column of triggers and commands
docs/RULES.md                 # regenerated
test/command-returns.test.js  # parse, parse errors, JSON, responseOf per outcome, rules and counts, per-line checks, board note and clip, columns, unchanged outputs
test/api.test.js              # responseOf export, if the test lists exports
test/cli-commands.test.js     # unchanged rows without @returns (existing assertions keep passing)
site/eventline.js             # rebuilt
```

**Structure Decision**: `responseOf` lives in `lib/model.js` beside `Model.recordings`, because the rules, the public API and the tests need the same answer, and the board and listings share `returnsText` from the same file.
Both rules live in `lib/rules/core.js` as one `returnIssues` group beside #85's `appendIssues`, because they belong to the core profile and need no `eventmodeling` rule.
The parser takes `@returns` out of `annotations`, as #85 takes `append` and `conflict`, so no output carries it twice.

## Complexity Tracking

None.
