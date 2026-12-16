# Implementation Plan: State what a write does when regions lose contact

**Branch**: `feat/split-choice-126` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

The parser reads `@split(refuse|accept)` on a boundary and on a command with no boundary into a `split` field, removed from `annotations`, with two exact parse errors.
The region count the deployment diagram uses moves from `lib/diagram/system.js` to `lib/model.js`, so the new core rule `split-guard` and the diagram count regions the same way, on a boundary or a boundary-less command.
`split-guard` reports a command once when its scope accepts during a split, runs in two or more regions, and a reject guard names a fact the command reads.
`shardSub` appends the stated value last in the shard caption; `boundaries` and `commands` add a `split` column only when some statement states one.
Docs: a PACELC section in `docs/CONSISTENCY.md`, `@split` in `docs/LANGUAGE.md`, the regenerated `docs/RULES.md`, the conditional columns in `EVENTLINE-AXI.md`, and a "not checked" note beside each `@replication` example.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; a new `test/split-choice.test.js`; `test/consistency-guide.test.js` and `test/docs-examples.test.js` cover the new doc blocks.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: edit loop under 50 ms at 30 kB; the rule is O(c·β·n) over commands, branches and read names, with one boundary map built per check.
**Constraints**: `lib/` stays pure; bundle at or under 60,000 bytes gzip; docs one sentence per line, no em dashes; tests filter findings by rule id.
**Scale/Scope**: 6 source files, 1 new test file, 7 doc files, the rebuilt bundle.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | parser, model, rule and diagram changes do no I/O; only the two listings are CLI side | pass |
| II. Model is the source of truth | caption and columns print only the stated value; no PA/EL label | pass |
| III. One implementation | one region count in `lib/model.js` for the rule and the diagram | pass |
| IV. Performance | changed P0 functions keep or gain budget blocks; bench before and after | pass |
| V. Generated docs | rule listed once in the catalogue; `docs/RULES.md` regenerated; no new docs file | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, bench in the PR | pass |

After design: unchanged.

## Benchmark before (main at 389d04a, this branch's spec commits only)

Node v22.23.3, Linux 6.18.58.1-microsoft-standard-WSL2, `node scripts/bench.js`, three runs.

| scale | bytes | parse ms | check ms | board ms | loop ms | deploy ms |
|---|---|---|---|---|---|---|
| 1x | 2646 | 0.71 / 0.62 / 0.70 | 0.69 / 0.52 / 0.50 | 2.72 / 1.94 / 1.89 | 1.69 / 1.50 / 1.49 | 1.99 / 1.48 / 1.54 |
| 10x | 26019 | 1.94 / 1.84 / 1.63 | 2.34 / 1.97 / 1.72 | 36.65 / 33.64 / 31.60 | 32.27 / 33.06 / 28.72 | 10.61 / 10.89 / 10.66 |
| 50x | 132419 | 7.88 / 7.20 / 7.54 | 9.47 / 8.48 / 7.79 | 1265.64 / 1201.34 / 1286.75 | 1404.87 / 1213.32 / 1211.96 | 131.06 / 117.36 / 118.16 |
| 50x+@link | 132501 | 6.98 / 5.24 / 5.12 | 16.18 / 12.34 / 13.08 | 1257.86 / 1217.33 / 1258.39 | 1164.78 / 1201.16 / 1165.79 | 114.77 / 116.22 / 111.84 |
| 50x+@board | 132501 | 6.48 / 5.64 / 5.71 | 86.19 / 91.02 / 81.03 | 1203.10 / 1240.17 / 1161.74 | 1201.67 / 1201.50 / 1183.57 | 120.58 / 125.40 / 113.73 |
| 50x-shared | 131177 | 4.68 / 5.30 / 5.40 | 7.09 / 8.21 / 6.21 | 137.98 / 137.28 / 131.66 | 139.04 / 135.44 / 132.87 | 271.43 / 249.91 / 241.99 |

`site/eventline.js`: 49,248 bytes gzip (`zlib.gzipSync`).
The 50x board and loop columns are dominated by the board's superlinear step tracked in #127, not by this change.
The bench model declares regions but no `@split`, so `split-guard` runs and reports nothing; the after run shows its cost on the check column.

## Project Structure

### Documentation (this feature)

```text
specs/029-split-choice/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/parser.js               # SPLIT_FORM; splitFrom(); parseBoundary and parseCommand read @split; placement error first
lib/model.js                # Model.regionCount(statement, all), moved from regionCountOf in system.js
lib/diagram/system.js       # uses Model.regionCount; shardSub appends the split text last and gains a budget block
lib/rules/core.js           # splitIssues(model): split-guard; added to coreIssues
lib/rules/catalogue.js      # R('split-guard', 'core', 'warn', 'boundary', ...)
lib/commands/boundaries.js  # conditional split column after shardKey
lib/commands/commands.js    # conditional split column last
test/split-choice.test.js   # parsing, errors, rule, listings, caption, unchanged boundaries listing
docs/LANGUAGE.md            # @split: where it attaches, values, parse errors
docs/CONSISTENCY.md         # PACELC section with the console finding and the refuse model
docs/RULES.md               # regenerated
EVENTLINE-AXI.md            # conditional split columns of boundaries and commands
docs/GLOSSARY.md, docs/SYSTEM-CONTEXT.md, docs/INTERVIEW_SIMULATION.md  # @replication is not checked
site/eventline.js           # rebuilt
```

**Structure Decision**: the region count moves to `lib/model.js`, which both `lib/rules/core.js` and `lib/diagram/system.js` already load, so the rule does not import diagram code (R2).

## Complexity Tracking

None.
