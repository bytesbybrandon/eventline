# Tasks: State what a write does when regions lose contact

**Input**: `specs/029-split-choice/`
**Tests**: in the new `test/split-choice.test.js`, plus `test/consistency-guide.test.js` and `test/docs-examples.test.js` for the docs; rule tests filter findings by rule id.

## Phase 1: Setup

- [X] T001 Run `npm test` and record the count; bench before is in plan.md

## Phase 2: Foundational

- [X] T002 Move `regionCountOf` from `lib/diagram/system.js` to `Model.regionCount` in `lib/model.js` and use it in `system.js`

## Phase 3: User Story 1 - State the choice (P1)

- [X] T003 [US1] Tests: boundary and boundary-less command carry `split`, removed from `annotations`; absent means no key; every FR-003 form gives the exact message, a repeat adds the suffix; FR-004 message on a bounded command, also when the value is invalid; `@split` on a read model stays a free annotation, in `test/split-choice.test.js`
- [X] T004 [US1] `SPLIT_FORM`, `splitFrom` and the placement error in `lib/parser.js`, with budget blocks kept

## Phase 4: User Story 2 - split-guard (P1)

- [X] T005 [US2] Tests: two-region username model gives one `split-guard` with accept, none with refuse, none with `@cost(regions=1)`, none with one or no region; `@accept` marks it; boundary-less command with accept reports once, and not with `@cost(regions=1)` on the command; a `from [...]` read model guard reports; a parameter-only guard does not; one finding per command with two history rejects, in `test/split-choice.test.js`
- [X] T006 [US2] `R('split-guard', ...)` in `lib/rules/catalogue.js`; `splitIssues` in `lib/rules/core.js` with a budget block; run `node scripts/build-rules-doc.js`

## Phase 5: User Story 3 - Readers see it (P2)

- [X] T007 [US3] Tests: `boundaries` without `@split` matches today's exact TOON and JSON; with it, a `split` column after `shardKey`; `commands` gains `split` last only when a command states it; deployment caption with refuse, accept, a shard count, and one region, in `test/split-choice.test.js`
- [X] T008 [US3] Conditional columns in `lib/commands/boundaries.js` and `lib/commands/commands.js`; caption text and budget block in `shardSub` in `lib/diagram/system.js`

## Phase 6: User Story 4 - Docs (P2)

- [X] T009 [US4] Check Abadi 2012 against its DOI page; write the PACELC section in `docs/CONSISTENCY.md` (console finding, clean refuse model)
- [X] T010 [US4] `@split` in `docs/LANGUAGE.md`; conditional columns in `EVENTLINE-AXI.md`; `@replication` notes in `docs/GLOSSARY.md`, `docs/SYSTEM-CONTEXT.md`, `docs/INTERVIEW_SIMULATION.md`

## Phase 7: Polish

- [X] T011 Run `node scripts/build-site.js`; confirm only `site/eventline.js` changed among built files; measure the gzip bundle
- [X] T012 Run `npm test`, `node scripts/bench.js` three times, the quickstart, and the SC-005 grep

## Dependencies

- T002 before T006 and T008; T004 before T005 and T007 pass; tests before their implementation; docs after the rule text is fixed; polish last.

Totals: 12 tasks; US1 2, US2 2, US3 2, US4 2, setup, foundational and polish 4.
