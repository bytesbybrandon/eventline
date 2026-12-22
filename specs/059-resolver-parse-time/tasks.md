# Tasks: Recover the parse time the name resolver added

**Input**: `specs/059-resolver-parse-time/`
**Tests**: in `products/eventline/test/context-names.test.js`, plus the full suite and a scripted JSON comparison against main.

## Phase 1: Setup

- [X] T001 Run `npm test`, record `site/eventline.js` and `site/diagrams.js` gzip sizes, and run `node scripts/bench.js` on the baseline lib, main and the branch before changes

## Phase 2: Foundational

- [X] T002 Tests: `LEAK` matches `repeated`; the index holds one entry for a name one scope defines and an array for two; a name defined twice in one scope and once in another gives the repeat error at the second line with `first` on the first, in `test/context-names.test.js`

## Phase 3: User Story 1 - Parsing gets back part of the time names added (P1)

- [X] T003 [US1] Index value as an array of final size, exact-size `els`, indexed loops, `add` and `pick` helpers, box names set on the second scope, `model.repeated`, in `lib/scopes.js`
- [X] T004 [US1] `matches` only for ambiguous references; `lost` only when set, in `lib/scopes.js` (the shared descriptor and a fast path in `find` were dropped: they cost bundle bytes and measured slower)
- [X] T005 [US1] Readers: `pairs` in `lib/flows.js` and `flowIssues` in `lib/rules/flows.js` read `target`; `awaitIssues` in `lib/rules/core.js` tests `matches.length`
- [X] T006 [US1] `repeats()` from `model.repeated` and the index in `lib/parser.js`
- [X] T007 [US1] Budget blocks for `find`, `resolve`, `indexOf`, `add`, `pick` and `repeats`; doc comments of `resolve` and `find`

## Phase 4: User Story 2 - Nothing a user sees changes (P1)

- [ ] T008 [US2] Scripted `parse -f json` comparison of every `.dsl` model and fixture, branch against main; record the file count and result
- [X] T009 [US2] Trim the added code until `site/eventline.js` gzip growth is 0, or stop and report the exact bytes (114 bytes, approved by the owner)

## Phase 5: Polish

- [ ] T010 Paired separate-process microbench (50x and 10x), interleaved bench, `scripts/bench.js` after, and allocation per parse, for the PR
- [X] T011 Narrow the parse exception with the new figures, and record the bundle exception (+111 bytes on main 8bf0c23, within the 114 approved), in `PERFORMANCE-STANDARDS.md`; docs-steward maintain mode
- [ ] T012 Merge main, run `node scripts/build-site.js`, `npm test` and the quickstart

## Dependencies

- T002 before T003 to T006; T003 before T004 and T006; T005 with T004; T009 after T003 to T007; polish last.

Totals: 12 tasks; US1 5, US2 2, setup, foundational and polish 5.
