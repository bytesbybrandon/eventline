# Implementation Plan: Warn when a guard reads a field off a list read model

**Branch**: `feat/list-read-guard-129` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

A new core rule `list-read-guard` (warn, `references`) in `lib/rules/core.js`, in `factIssues` right after the per-read `readIssue`, so its finding comes after that read's `strong-async-read`, `lagging-guard` or `freshness` finding.
For each command `from [...]` read of a declared read model whose `@query` says `returns=list` or `returns=page`, it looks for the first guard that contains the read's alias, or the read model name when there is no alias, as a whole word followed by `.` and a word.
If one exists, it fires once on the command's line, naming the command, the read model, the cardinality and the guard, and pointing to `count(alias)`, a `one` read model keyed by both values, or a `*` fact in `on [...]` with `count(...)`.
It runs independently of `lagging-guard`; policies are not checked.
The catalogue entry gets a bad and good example, `docs/RULES.md` is regenerated, and `docs/LANGUAGE.md` gains one sentence under `@query(returns, spec)` and one under "Reading through a read model".
No example, docs block or golden changes; the version is not bumped, and the PR body carries the release note.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`, with a new `test/list-read-guard.test.js`; `test/rules.test.js` checks the catalogue example; `test/consistency-guide.test.js` and the guarantee goldens must pass unchanged.
**Target Platform**: Node CLI and the browser bundle.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0 edit loop under 50 ms at 30 kB. The new work is O(reads x guards) per command with one regex test each, and it runs only for reads of `list` or `page` read models.
**Constraints**: `lib/` stays pure; docs use one sentence per line and no em dashes; `site/eventline.js` under 60,000 bytes gzip.
**Scale/Scope**: one rule function, one catalogue entry, two docs sentences, one test file.

### Bench before (origin/main at 389d04a, this machine)

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.60      0.44      1.77      1.33      1.44
10x        26019    1.60      1.63      27.72     25.03     9.64
50x        132419   6.16      7.52      1212.57   1233.31   114.47
50x+@link  132501   5.87      12.51     1300.23   1315.41   125.54
50x+@board 132501   5.98      90.31     1336.59   1342.83   119.59
50x-shared 131177   6.33      8.12      155.76    180.84    302.97
site/eventline.js: 158.3 kB raw, 49.2 kB gzip (49,248 bytes)
```

The P0 number is the 10x loop column, 25.03 ms, under the 50 ms budget.
The 50x board times are over the P2 target before this change and come from the board, which this change does not touch.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the rule is a pure function of the model | pass |
| II. Model is the source of truth | it reads only the stated `@query` and the guard text | pass |
| III. One implementation | site bundle rebuilt with `node scripts/build-site.js` | pass |
| IV. Performance | P0 check path; bench before and after | pass |
| V. Generated docs | catalogue entry; `docs/RULES.md` regenerated | pass |
| VI. Verified changes | `npm test`, builds, bench; no golden changes | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/030-list-read-guard/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/rule.md
```

### Source Code (repository root)

```text
lib/rules/core.js              # listReadIssue after readIssue in factIssues; shared regex escape
lib/rules/catalogue.js         # list-read-guard entry with bad and good example, after lagging-guard
docs/RULES.md                  # regenerated
docs/LANGUAGE.md               # @query(returns, spec) sentence; policies sentence under Reading through a read model
test/list-read-guard.test.js   # new
site/eventline.js              # rebuilt
```

**Structure Decision**: the rule sits beside `readIssue` because it is a per-read check and its finding must follow that read's finding.

## Complexity Tracking

None.
