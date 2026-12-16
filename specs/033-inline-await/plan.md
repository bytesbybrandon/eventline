# Implementation Plan: Report a position wait on an inline read model

**Branch**: `feat/inline-await-125` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

A new core rule `inline-await` (warn, `references`) in `lib/rules/core.js`, inside the existing `awaitIssues`.
For each read model line with `@awaits`, `awaitIssues` first emits one `inline-await` warning when the line is declared `@update(inline)`, then the per-name `unknown-await` and `unrelated-await` findings as today.
So the new finding comes before that read model's other wait findings, and `inline-foreign-event`, which `viewIssues` emits earlier, keeps its place.
The message names the read model and every awaited name in written order, joined with `, `, and says to drop `@awaits` or declare the read model `@update(async)`.
The catalogue entry goes right after `unrelated-await`, with the bad and good examples FR-006 fixes; `docs/RULES.md` is regenerated and the site rebuilt.
`docs/LANGUAGE.md` gains one sentence in "Read your own writes" and `docs/CONSISTENCY.md` one sentence in "Reading your own write"; no model, example or golden changes.
The version is not bumped, and the PR body carries the release note.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`, with a new `test/inline-await.test.js` that filters findings by rule; `test/rules.test.js` checks the catalogue; `test/docs-examples.test.js`, `test/consistency-guide.test.js`, `test/read-your-writes.test.js`, `test/readmodel-update.test.js` and the guarantee goldens must pass unchanged.
**Target Platform**: Node CLI and the browser bundle.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0 edit loop under 50 ms at 30 kB. The new work is one comparison per read model with `@awaits`, inside a function that already runs only when some read model has `@awaits`.
**Constraints**: `lib/` stays pure; docs use one sentence per line and no em dashes; `site/eventline.js` at or under 60,000 bytes gzip.
**Scale/Scope**: one branch in one rule function, one catalogue entry, two docs sentences, one test file.

### Bench before (origin/main at 25cf8f5, this machine)

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.59      0.44      1.63      1.69      1.28
10x        26019    1.70      1.63      14.63     12.45     6.33
50x        132419   6.33      7.38      184.79    185.51    42.53
50x+@link  132501   4.48      14.17     175.20    168.98    44.52
50x+@board 132501   4.64      13.81     174.23    167.59    41.30
50x-shared 131177   4.97      5.56      54.83     50.98     159.33
site/eventline.js: 162.8 kB raw, 50.6 kB gzip
```

The P0 number is the 10x loop column, 12.45 ms, under the 50 ms budget.
The exact gzip size of `site/eventline.js` on main is 50,607 bytes, measured with `zlib.gzipSync` of the whole file.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the rule is a pure function of the parsed model | pass |
| II. Model is the source of truth | it reads only the stated `@update` and `@awaits`; the board is unchanged | pass |
| III. One implementation | site bundle rebuilt with `node scripts/build-site.js` | pass |
| IV. Performance | P0 check path; budget block of `awaitIssues` updated; bench before and after; bundle at or under 60,000 bytes | pass |
| V. Generated docs | catalogue entry; `docs/RULES.md` regenerated; docs one sentence per line, no em dashes | pass |
| VI. Verified changes | `npm test`, builds, bench; no golden changes | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/033-inline-await/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/inline-await.md
```

### Source Code (repository root)

```text
lib/rules/core.js              # inline-await first per read model in awaitIssues; doc comment and budget block updated
lib/rules/catalogue.js         # inline-await entry after unrelated-await, with bad and good example
docs/RULES.md                  # regenerated
docs/LANGUAGE.md               # one sentence after the unrelated-await sentence in Read your own writes
docs/CONSISTENCY.md            # one sentence after the unknown-await and unrelated-await sentence in Reading your own write
test/inline-await.test.js      # new
site/eventline.js              # rebuilt
```

**Structure Decision**: the rule lives in `awaitIssues` because that function already walks exactly the read models with `@awaits`, and emitting it first there gives the ordering FR-005 asks for without touching `viewIssues`.

## Complexity Tracking

None.
