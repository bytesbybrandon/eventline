# Tasks: Teach decisions that depend on an event not having happened

**Input**: `specs/007-absence-checks/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 and SC-002; they go in `test/absence.test.js`.

## Phase 1: Setup

- [ ] T001 Confirm `npm test` passes on the branch before changes

## Phase 2: Foundational

No foundational work: no entities change (`data-model.md`).

## Phase 3: User Story 1 - Learn how to write an absence check (P1)

**Goal**: the language reference teaches plain facts, `*` facts and the count guard.
**Independent test**: the new example has no errors or warnings under every rule set.

- [ ] T002 [US1] Write a test that extracts the Absence checks example from `docs/LANGUAGE.md` and asserts no errors or warnings under core, workshop, eventmodeling and slicerm, in `test/absence.test.js`
- [ ] T003 [US1] Add `#### Absence checks` at the end of Primitive 1 in `docs/LANGUAGE.md`: plain fact definition, `*` with and without a window, and a full username claim model (not a fragment)

## Phase 4: User Story 2 - A finding that points to the right pattern (P2)

**Goal**: `optional-on` names each fact and suggests a fix that fits it.
**Independent test**: the finding text for a plain fact, an argument-free fact and a `*` fact.

- [ ] T004 [US2] Write tests for one finding per marked fact, the plain-fact suggestion with and without arguments, and the `*` fact message, in `test/absence.test.js`
- [ ] T005 [US2] Raise one `optional-on` finding per marked fact with the messages in `research.md` R2, in `lib/rules/core.js`
- [ ] T006 [US2] Reword the `optional-on` description and fix in `lib/rules/catalogue.js`

## Phase 5: Polish

- [ ] T007 Run `node scripts/build-rules-doc.js` and `node scripts/build-site.js`
- [ ] T008 Run `npm test`
- [ ] T009 Run the steps in `specs/007-absence-checks/quickstart.md`

## Dependencies

- T002 before T003; T004 before T005.
- US1 and US2 are independent of each other.
- Polish runs last.

## Parallel Examples

- T003 and T005 touch different files and can run together once their tests exist.

## Strategy

MVP is US1, the docs; US2 makes the finding point to it.

Totals: 9 tasks; US1 2, US2 3, setup and polish 4.
