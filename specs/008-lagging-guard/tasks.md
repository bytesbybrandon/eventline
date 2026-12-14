# Tasks: Warn when a rule is guarded by a value from a lagging read model

**Input**: `specs/008-lagging-guard/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 to SC-003; new ones go in `test/lagging-guard.test.js`.

## Phase 1: Setup

- [ ] T001 Run `npm test` and `node scripts/bench.js` on the branch before changes

## Phase 2: Foundational

- [ ] T002 Rewrite `examples/payment-webhook.dsl` to decide from `payment-captured*` facts and remove the fallback command and `WebhookDedupView` (research R4); mirror it in `docs/EXAMPLES.md`
- [ ] T003 Drop the "dedup-down" requirement and `WebhookDedupView` from the payment-webhook prompt in `site/app/prompts.json`
- [ ] T004 Move the variants assertions in `test/parser.test.js` and `test/diagram.test.js` to inline models

## Phase 3: User Story 1 - Warned when a rule rests on a read model alone (P1)

- [ ] T005 [US1] Tests: username and dedup models warn once on the command line with the names and suggestions; `@fresh` and `@eventual` warn; `@strong` does not; an unaliased read counts by name; a name inside a longer hyphenated word does not; one guard using two reads warns for each; `default` and `always` never count; policies never warn, in `test/lagging-guard.test.js`
- [ ] T006 [US1] Implement `lagging-guard` beside `freshness` in `lib/rules/core.js`
- [ ] T007 [US1] Add the `lagging-guard` entry in `lib/rules/catalogue.js`

## Phase 4: User Story 2 - Reference data stays quiet (P1)

- [ ] T008 [US2] Tests: a guard that also names an `on` event by name or alias is quiet; a read used only in event fields is quiet; one using guard without an event still warns; `@accept` accepts it; no shipped example and no docs code block warns, in `test/lagging-guard.test.js`
- [ ] T009 [US2] Correct the rate-limiter guards in `docs/GLOSSARY.md` and `docs/INTERVIEW_SIMULATION.md` to `count(request-logged)`

## Phase 5: User Story 3 - One finding per risky read (P2)

- [ ] T010 [US3] Tests: `freshness` is skipped for a read that triggers `lagging-guard` and fires for a reference read, in `test/lagging-guard.test.js`

## Phase 6: Polish

- [ ] T011 Language reference: mention `lagging-guard` with freshness, replace the `from [Existing(id) @optional]` advice with a pointer to Absence checks, and state the bare-word limit, in `docs/LANGUAGE.md`
- [ ] T012 Version 1.10.0 in `package.json`
- [ ] T013 Run `node scripts/build-rules-doc.js` and `node scripts/build-site.js`, regenerate the payment-webhook golden and review its diff
- [ ] T014 Run `npm test`, the quickstart and `node scripts/bench.js`

## Dependencies

- T002 to T004 before the story phases, because the shipped-example test needs the rewrite.
- Each test task before its implementation task.
- Polish runs last.

## Parallel Examples

- T009 and T011 touch different docs and can run together.

## Strategy

MVP is US1 plus US2 together, since a warning without the reference-data exemption would be noise.

Totals: 14 tasks; foundational 3, US1 3, US2 2, US3 1, setup and polish 5.
