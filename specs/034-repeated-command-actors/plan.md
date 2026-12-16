# Implementation Plan: Keep every actor when command names repeat outside contexts

**Branch**: `fix/repeated-command-actors-62` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

The board groups command declarations by name instead of by actor and name, so one name is one command group with a list of callers.
`commandGroups` in `lib/diagram/board.js` gains a `callers` list: one entry per distinct actor (compared without case) in source order, with that caller's actor as first written, its ids, its triggers, its parameter lists (distinct by `paramDefs`) and the start lines of its declarations.
`placeCommands` puts one actor box per caller in the command's column with the FR-006 ids, and draws each caller's trigger arrow with the FR-004 label.
`hangEvents` lists every caller's actor box among the command's slice members.
Everything else the board does with a command group (branches, facts, notes, boundary, annotations, ordering, policy targets) already reads the merged group, so it follows without change.
#63 lands first and gathers the routes of every declaration that shares one command box, which gives FR-003 with no work here beyond grouping by name.
A new core rule `command-signature-mismatch` (warn, `structure`) in `lib/rules/core.js` reports each declaration whose `paramDefs` differ from the first declaration of its name, naming both lines.
The dataflow diagram, the link index, `deps` and policy targets already identify a command by its name, and the other rules keep their identities, so they do not change; tests pin that.
`docs/LANGUAGE.md` describes repeated names; `docs/RULES.md` is regenerated; the site is rebuilt.
The version is not bumped, and the PR body carries the release note.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`, with a new `test/repeated-commands.test.js`; `test/rules.test.js` checks the catalogue; the guarantee goldens, `test/diagram.test.js`, `test/links.test.js`, `test/board-crossings.test.js` and `test/docs-examples.test.js` must pass unchanged.
**Target Platform**: Node CLI and the browser bundle.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0 edit loop under 50 ms at 30 kB. Grouping stays one Map pass over the declarations; callers add one Map per group; the new rule is one Map pass over the commands.
**Constraints**: `lib/` stays pure; docs use one sentence per line and no em dashes; `site/eventline.js` at or under 60,000 bytes gzip.
**Scale/Scope**: three board functions, one rule function, one catalogue entry, one docs section, one test file.
**Dependency**: #63 (`fix/shared-event-guards-63`, spec `035-shared-event-guards`) lands first. By the owner's decision of 2026-12-16, implementation starts now on top of #63's live branch: this branch is rebased onto `origin/fix/shared-event-guards-63`, rebased again as that branch moves, and rebased onto main once #63 merges; the PR opens only after that.

### Bench before (origin/main at 09a5957, this machine)

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.61      0.47      1.62      1.71      1.24
10x        26019    1.60      1.73      13.95     12.13     7.31
50x        132419   6.31      7.93      124.13    130.41    47.17
50x+@link  132501   5.27      10.59     127.54    119.86    43.27
50x+@board 132501   6.22      18.28     131.53    133.21    47.41
50x-shared 131177   4.82      6.40      56.03     51.05     175.11
site/eventline.js: 164.5 kB raw, 51.0 kB gzip
```

The P0 number is the 10x loop column, 12.13 ms, under the 50 ms budget.
The exact gzip size of `site/eventline.js` on main is 50,977 bytes, measured with `zlib.gzipSync` of the whole file.
The after numbers are taken on top of #63, so the PR also reruns the before numbers on the rebased main.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | board and rule changes are pure functions of the parsed model | pass |
| II. Model is the source of truth | the board now draws every actor the model states, instead of dropping one | pass |
| III. One implementation | site bundle rebuilt with `node scripts/build-site.js`; the playground uses the same board | pass |
| IV. Performance | P0 board and check paths; budget blocks of `placeCommands`, `hangEvents` and the new rule function updated; bench before and after; bundle at or under 60,000 bytes | pass |
| V. Generated docs | catalogue entry; `docs/RULES.md` regenerated; docs one sentence per line, no em dashes | pass |
| VI. Verified changes | `npm test`, builds, bench; no golden changes expected (research R6) | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/034-repeated-command-actors/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/diagram/board.js           # commandGroups groups by name with callers; placeCommands draws one actor box and arrow per caller; hangEvents lists every caller box
lib/rules/core.js              # signatureIssues: command-signature-mismatch, called from check
lib/rules/catalogue.js         # command-signature-mismatch entry, with bad and good example
docs/RULES.md                  # regenerated
docs/LANGUAGE.md               # "Strings, comments and repeated blocks": repeated names across actors and parameter lists, annotations, @slice
test/repeated-commands.test.js # new
site/eventline.js              # rebuilt
```

**Structure Decision**: the change sits where the collapse happens, in the board's grouping and placement, so the dataflow diagram, links, `deps` and policies, which already treat a name as one command, need no change.

## Complexity Tracking

None.
