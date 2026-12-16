# Implementation Plan: Check boundary invocation arity against its declaration

**Branch**: `fix/boundary-arity-66` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

A new core rule `boundary-arity` warns when a command's `in Name(args)` supplies a number of arguments that matches the key count of no declaration of `Name`.
`facts()` in `lib/rules/core.js` builds one map, `boundaryKeys`, from each boundary name to its distinct declared key counts in source order, once per `check` call.
`placementIssues` takes the facts object as a new fourth argument, so its call in `commandIssues` changes; it answers `unknown-boundary` from the map instead of scanning `model.boundaries` per command, and adds the arity warning when the name is declared and no count matches.
The argument count reuses the parser's `splitTop`, exported from `lib/parser.js`, so a binding is split exactly as a declaration's keys are (research R1).
The rule is added to `lib/rules/catalogue.js` with a bad and good example, `docs/RULES.md` is regenerated, and `docs/LANGUAGE.md` gains a sentence in "Primitive 4: Boundaries" and the grammar changes of FR-008.
The board, exports and listings do not change.
The version is not bumped, and the PR body carries the release note.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`, with a new `test/boundary-arity.test.js`; `test/rules.test.js` checks the catalogue example pair and unique ids; `test/docs-examples.test.js`, the guarantee goldens and `test/diagram.test.js` must pass unchanged; `test/site.test.js` checks the bundle budget.
**Target Platform**: Node CLI and the browser bundle.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0 edit loop under 50 ms at 30 kB. The map is one pass over the boundaries; each command does one map lookup and, when bound, one `splitTop` of its argument text, so the check stays linear and `unknown-boundary` loses its per-command scan.
**Constraints**: `lib/` stays pure; docs use one sentence per line and no em dashes; `site/eventline.js` at or under 60,000 bytes gzip.
**Scale/Scope**: one rule function changed, `facts()` extended, one export added to the parser, one catalogue entry, two docs, one test file.

### Bench before (origin/main at 910ae31, this machine, median of three runs)

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.59      0.50      1.85      2.00      1.15
10x        26019    1.76      1.69      15.67     14.19     8.04
50x        132419   7.20      11.12     132.55    144.36    53.79
50x+@link  132501   5.74      11.82     136.59    141.67    50.33
50x+@board 132501   5.14      17.44     134.58    136.05    48.29
50x-shared 131177   5.43      7.19      62.34     75.87     214.50
site/eventline.js: 176.1 kB raw, 54.7 kB gzip
```

The P0 number is the 10x loop column, 14.19 ms, under the 50 ms budget.
The SC-004 bar compares the check column: 0.50 ms at 1x, 1.69 ms at 10x and 11.12 ms at 50x.
The exact gzip size of `site/eventline.js` on main is 54,703 bytes, measured with `zlib.gzipSync` of the whole file.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the rule and the parser export are pure functions of the parsed model and its text | pass |
| II. Model is the source of truth | the rule reports only what the model states, a count mismatch, and the diagrams are untouched | pass |
| III. One implementation | the CLI and playground share `check`; the site bundle is rebuilt with `node scripts/build-site.js` | pass |
| IV. Performance | P0 rule path; `placementIssues` gains a budget block, `check`'s complexity line is updated; bench before and after; bundle at or under 60,000 bytes | pass |
| V. Generated docs | the rule lives in the catalogue and `docs/RULES.md` is regenerated with `node scripts/build-rules-doc.js`; docs one sentence per line, no em dashes | pass |
| VI. Verified changes | `npm test`, site build, bench; no golden changes expected (research R4) | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/040-boundary-arity/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md              (next step)
```

### Source Code (repository root)

```text
lib/parser.js             export splitTop
lib/rules/core.js         facts(): boundaryKeys; placementIssues(model, cmd, id, f): map lookup and boundary-arity; budget blocks
lib/rules/catalogue.js    R('boundary-arity', 'core', 'warn', 'boundary', ...) with example { bad, good }, after unknown-boundary
docs/RULES.md             regenerated
docs/LANGUAGE.md          Primitive 4 sentence; grammar: in-clause key list, boundary declaration production
site/eventline.js         rebuilt
test/boundary-arity.test.js   new
```

**Structure Decision**: the rule sits in `placementIssues`, beside `unknown-boundary`, because both resolve the same binding to its declaration and share the map; no new rule group is added to `check`.

## Complexity Tracking

No violations.
