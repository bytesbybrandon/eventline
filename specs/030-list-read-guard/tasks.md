# Tasks: Warn when a guard reads a field off a list read model

**Input**: `specs/030-list-read-guard/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 to SC-003; new ones go in `test/list-read-guard.test.js`, counting only `list-read-guard` findings.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` on the branch before changes, and record the gzip bytes of `site/eventline.js`

## Phase 2: User Story 1 - Warned when a guard treats a set of rows as one record (P1)

- [X] T002 [US1] Tests: the issue's `Matches` model warns once on the command line naming the command, `Matches`, `list` and the guard, with the fix text; `returns=page` names `page`; an unaliased read counts by name (`Matches.targetId`); several guards give one warning naming the first; one guard over two list reads warns for each; the finding follows the read's `lagging-guard` finding; `@accept` accepts it, in `test/list-read-guard.test.js`
- [X] T003 [US1] Implement `listReadIssue` after `readIssue` in `factIssues` in `lib/rules/core.js`, sharing the regex escape with `names`
- [X] T004 [US1] Add the `list-read-guard` entry with a bad and good example after `lagging-guard` in `lib/rules/catalogue.js`

## Phase 3: User Story 2 - Reads that state one record, or no size, stay quiet (P1)

- [X] T005 [US2] Tests: `returns=one` and no `@query` are quiet; `default` and `always` never count; an alias inside a longer word (`mm.targetId`, `room.targetId`) does not count; a policy guarded by a field of a list read is quiet; no shipped example and no docs code block gives a `list-read-guard` finding, in `test/list-read-guard.test.js`

## Phase 4: User Story 3 - Whole-set forms stay quiet (P2)

- [X] T006 [US3] Tests: `count(m) > 0`, `liked(m, targetId)` and `m == targetId` are quiet, in `test/list-read-guard.test.js`

## Phase 5: Polish

- [X] T007 Language reference: one sentence under `@query(returns, spec)` and one on policies under "Reading through a read model", in `docs/LANGUAGE.md`
- [X] T008 Run `node scripts/build-rules-doc.js` and `node scripts/build-site.js`, and confirm no golden, example or docs block other than `docs/RULES.md` and `docs/LANGUAGE.md` changed
- [X] T009 Run `npm test`, the quickstart, `node scripts/bench.js`, and measure the gzip bytes of `site/eventline.js`

## Dependencies

- T002 before T003 and T004.
- T005 and T006 after T003.
- Polish runs last.

## Parallel Examples

- T005 and T006 add tests to the same file but touch no shared code and can be written together.

## Strategy

MVP is US1 plus US2 together, since the warning is only useful if reads that state one record stay quiet.

Totals: 9 tasks; US1 3, US2 1, US3 1, setup and polish 4.
