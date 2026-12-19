# Implementation Plan: always works like finally

**Branch**: `feat/always-finally-185` | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

## Summary

`lib/model.js` gains one predicate, `alwaysRuns(cmd)`, which says whether a block's `always` events can be recorded (some branch does not refuse, or the block has no default).
`Model.recordedEvents` uses it, and a new `Model.noMatchResponse(cmd)` builds what the caller gets when no guarded branch matches from `Model.responseOf` with an empty, non-refusing outcome.
In `lib/rules/core.js`, `no-events` reads `Model.recordedEvents`, `missing-default` skips a block with an `always` edge, the new `always-repeated` warns per branch and event, `unsourced-return-field` also checks `Model.noMatchResponse`, and the `unknown-return` and `unknown-await` messages are reworded.
`lib/parser.js` `eventLine` also looks at `always` edges.
The catalogue gains one entry and rewords four, RULES.md is regenerated, and LANGUAGE.md is rewritten where it describes `always`, `@returns`, `@position` and `unknown-await`.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` from the root; mainly `products/eventline/test/always.test.js`, `test/open-catalogue.test.js`, `test/guarantee.test.js`, `test/site.test.js`.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site, in the npm workspace under `products/eventline/`.
**Performance Goals**: P0 edit loop at 30 kB within 5% of main; every change is O(branches + emits) per command.
**Constraints**: the `lib/index.js` path stays pure; bundle at most 64,000 bytes gzip, measured 62,530 on main (1,470 bytes of headroom); docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: three library files, the catalogue, two docs, two test files changed, one generated doc.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | every change is in `lib/model.js`, `lib/rules/` and `lib/parser.js`, with no file or network access | pass |
| II. Model is the source of truth | the no-match case adds what the model states (`always` events) and nothing it does not | pass |
| III. One implementation | one predicate and one no-match helper in `lib/model.js`, read by every rule that needs them; the bundle and the CLI share them | pass |
| IV. Performance | P0 rules change; linear; bench before and after, alternating | pass, to be measured |
| V. Generated docs | RULES.md regenerated with `node scripts/build-rules-doc.js`, never hand-edited | pass |
| VI. Verified changes | test-first per acceptance row; goldens unchanged; site rebuilt | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/052-always-finally/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/eventline/lib/model.js            # alwaysRuns predicate; recordedEvents uses it; Model.noMatchResponse
products/eventline/lib/rules/core.js       # no-events, missing-default, always-repeated, unsourced-return-field, unknown-return and unknown-await messages
products/eventline/lib/rules/catalogue.js  # always-repeated entry; missing-default, no-events, unknown-return, unknown-await why text
products/eventline/lib/parser.js           # eventLine counts always edges
products/eventline/docs/LANGUAGE.md        # Explicit Fallback, Always, @returns, @position, unknown-await lines
products/eventline/docs/RULES.md           # regenerated
products/eventline/test/always.test.js     # #185 acceptance rows, edge cases; lines 58, 65, 67 updated (FR-015)
products/eventline/test/open-catalogue.test.js  # exceptions for the new and reworded entries (FR-014)
products/eventline/site/eventline.js       # rebuilt
```

**Structure Decision**: the predicate and the no-match helper live in `lib/model.js` beside `Model.recordedEvents` and `Model.responseOf`, which every reader already loads. `Model.responseOf` keeps its signature.

## Reviewer notes carried in

1. LANGUAGE.md line 274 changes "never records" to "can record nothing", and line 235 says `unknown-return` counts the `always` events in the no-match case.
2. FR-014: the reworded entries are still compared with 1.22 on `id`, `severity`, `category`, `profile` and `title`; only `why` and `fix` are left out.
3. The `unsourced-return-field` message for the no-match case says "when no guarded branch matches, the always edge records ..." rather than "the branch \"always\"".

## Review notes on the plan

- `test/read-your-writes.test.js` line 111 asserts `/never records/` on `unknown-await`; it changes to `/can record nothing/` (FR-015).
- The no-match `unsourced-return-field` check runs after the branch loop, so an existing `the branch "always"` finding for the same shape and field wins and the no-match one is deduplicated by the same key.
- `test/always.test.js` gets a test for SC-004: a reserved name clashing with an event recorded only on an `always` edge names that edge's line.
- `no-events` keeps firing when every outcome refuses, and its message changes from "every branch refuses, so its always events are never recorded" to "every outcome refuses, so its always events are never recorded" (FR-005).
- The P0 budget headers (CC, branch coverage, CRAP) of `branchIssues`, `unsourcedReturns` and `Model.recordedEvents` are refreshed from measurement, with the bench before and after.
- The docs-steward refresh of `.documentation/project.json` is skipped here, as tracked in #97, and the PR says so.
- `test/command-returns.test.js` line 95 matches `/records nothing/`, which the reworded `unknown-return` message keeps.

## Bundle

Main is 62,530 bytes gzip against a 64,000 budget.
The new catalogue entry has no `example` block, to save bytes; the rule code, entry and rewording are estimated at 300 to 500 bytes gzip.
The PR reports the measured size.

## Complexity Tracking

None.
