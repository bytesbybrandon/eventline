# Implementation Plan: State a command's append condition and what happens on a conflict

**Branch**: `feat/append-condition-85` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

`parseCommand` takes `@append(...)` and `@conflict(...)` out of a command's annotations, checks their forms, and stores them as `cmd.append` (the names as written) and `cmd.conflict` (`{ action: 'retry', limit }` with a number, or `{ action: 'fail' }`), present only when written.
A new pure helper in `lib/model.js`, `Model.appendCoverage(cmd, boundaryEvents)`, resolves a written condition against the command's own `on` facts and boundary: which facts it covers, which names select nothing, and which name a shared alias.
`Model.boundaryEvents(model)` maps each boundary name to the event types recorded by commands in it, computed once per check and once per board.
Two core rules join `lib/rules/core.js` as one `appendIssues` group: `unknown-append-item` at error and `guard-outside-append` at warn, both reading the coverage helper.
A written `@append` states a consistency scope, so `command-boundary` and `boundaries` count it beside a tag query, and their catalogue text and messages say "a boundary, a tag query or an append condition".
The board's command grouping keeps each line's condition: it records the facts each line leaves out and one note per line, instead of letting a later line's annotations overwrite an earlier one's.
`decideLabel(f, outside)` adds `not in append` for a left-out fact, `checkLabel` adds ` (not in append)` for a left-out fact with no box, and `commandNotes` adds the append note after `translates`, `checks` and `rejects`.
`parse -f json` carries `append` and `conflict` with no command change, because it serializes commands as parsed.
Models with no append or conflict annotation print what they print today, except the reworded `boundaries` and `command-boundary` text in `validate`, `rules`, `docs/RULES.md` and the guarantee goldens that hold those messages.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; a new `test/append-condition.test.js`, plus the `decideLabel` cases in `test/diagram.test.js`, the rules catalogue test, the playground highlighter test and the guarantee goldens.
**Target Platform**: Node CLI; the parser, model, rules and diagrams are also bundled as `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: parse, check and one board render under 50 ms at 30 kB; a command with no `@append` pays one property test, the boundary event map is built once per check and once per board in O(c·β·m), and coverage is O(n·o) per command with a written condition, for n names and o `on` facts.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; `site/eventline.js` at or under 60 kB gzip.
**Scale/Scope**: parser, model, core rules, catalogue, board, four docs, one new test file, regenerated rules doc, goldens with reworded messages, rebuilt site bundle.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | parser, model, rules and diagrams stay free of file and network access | pass |
| II. Model is the source of truth | the board draws only a written condition; default protection is not drawn or inferred on the diagram | pass |
| III. One implementation | one coverage helper in `lib/model.js` shared by the rules and the board; site rebuilt | pass |
| IV. Performance | P0 functions touched (`parseCommand`, core `check` groups, `placementIssues`, `modelIssues`, `commandGroups`, `decideLabel`, `placeDecides`, `commandNotes`); budget blocks updated; bench before and after in the PR | pass |
| V. Generated docs | both rules in `lib/rules/catalogue.js`; `docs/RULES.md` regenerated; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `node scripts/bench.js` | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/016-append-condition/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/append-condition.md
```

### Source Code (repository root)

```text
lib/parser.js                 # appendFrom and conflictFrom take @append/@conflict out of a command's annotations, with their parse errors
lib/model.js                  # Model.boundaryEvents(model); Model.appendCoverage(cmd, boundaryEvents)
lib/rules/core.js             # appendIssues (unknown-append-item, guard-outside-append); statesScope in placementIssues and modelIssues
lib/rules/catalogue.js        # two new rules; reworded boundaries and command-boundary
lib/diagram/board.js          # commandGroups keeps per-line outside facts and notes; decideLabel(f, outside); checkLabel; commandNotes
docs/LANGUAGE.md              # Append conditions part after Tag queries; Boundaries sentence; grammar; Notes and annotations line
docs/GLOSSARY.md              # Append condition entry; links from boundary and tag query entries
docs/EVENT-MODELING.md        # DCB paragraph and table row
docs/RULES.md                 # regenerated
test/append-condition.test.js # parse, parse errors, JSON, rules and counts, scope rules, board notes and labels, grouping, Mermaid and DOT, unchanged outputs
test/diagram.test.js          # decideLabel with the outside flag
test/fixtures/guarantee/*.json  # only those holding a boundaries or command-boundary message, regenerated on purpose
site/eventline.js             # rebuilt
```

**Structure Decision**: the coverage resolver lives in `lib/model.js` beside `Model.recordings`, because both the rules and the board need the same answer and neither should import the other.
Both rules live in `lib/rules/core.js` as one `appendIssues` group beside #84's `tagQueryIssues`, because they belong to the core profile.
One `statesScope(cmd)` test, a tag query or a written `@append`, replaces `hasTagQuery` in `placementIssues` and `modelIssues`.
The parser takes both annotations out of `annotations`, as #83 takes `tags` out of an event declaration's annotations, so no output carries them twice.

## Complexity Tracking

None.
