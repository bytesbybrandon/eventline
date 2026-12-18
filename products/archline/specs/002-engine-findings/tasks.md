# Tasks: Fix the engine correctness findings

**Input**: `specs/002-engine-findings/` (spec, plan, research, data-model)

Each finding group is a pair: a commit adding failing tests to `test/findings.test.js` (named with the finding ids), then the fix commit. Recordings are re-recorded once at the end.

## Phase 1: Setup

- [X] T001 Create `test/findings.test.js` with helpers to import fixtures in each topology and persistence and to query the view by role, label and edge

## Phase 2: Foundational

- [X] T002 Failing tests for the draft facts (data-model.md `Draft`): unique issuer commands, `policies`, `readModels`, `commandReads`, no `invoke`/`call`/`trigger`/`project` edges
- [X] T003 Translation emits the draft facts in `src/adapters/eventline.js`; `DOC_VERSION` 6 in `src/domain/decider.js`; codec tests moved to 6

## Phase 3: User Story 1 - Each element once, real interactions only (P1)

- [X] T004 [US1] Failing tests for F3, F4, F5, F6, F7, Q6, Q8 (spec US1 AC1 to AC7)
- [X] T005 [US1] Draw issuers, workers, automations, calls, recorded-event writes and `from` reads from the facts with the ownership rules (`commandOwner`, `policyOwner`, `readModelOwner`) in `src/domain/graph.js`, monolith first

## Phase 4: User Story 3 - Microservices own their data (P1)

- [X] T006 [US3] Failing tests for F2, Q5, Q7, Q12, Q14, Q4 and the core service rule (spec US3 AC1 to AC7)
- [X] T007 [US3] Microservices: bus in every style and the baseline, stores publish (outbox for state), consumers on the bus, projections per Conventions, events only in their owner's store, unrecorded events on the bus, read models owned and queried through owners, core service only when needed, in `src/domain/graph.js`
- [X] T008 [US3] Units: remove `deployableUnits`, draw a `unit` group around members, expand unit `scale` lines to members without their own in `src/arch/modules/deploy.js`

## Phase 5: User Story 2 - Requirements act where they matter (P1)

- [X] T009 [US2] Failing tests for F1, F8, Q1, Q2, Q3, Q10 (spec US2 AC1 to AC6), in each topology and persistence
- [X] T010 [US2] Requirement rules in `src/domain/requirements.js`: health keeps the highest target, load balancer for any multi-instance entry, caches and replicas per store with read models, burst queue per store with one consumer, autoscaling `scale` arrows, persistence labels everywhere

## Phase 6: User Story 4 - Baseline (P2)

- [X] T011 [US4] Failing tests for Q13 (write arrow, `API Server` label)
- [X] T012 [US4] Baseline write arrow and label in `src/domain/graph.js`

## Phase 7: Polish

- [X] T013 SC-002 and SC-003 checks over every recording, and the tracing test on the Conventions' allowed list, in `test/golden.test.js`
- [X] T014 Re-record `test/golden/behavior.json`; build the PR table of changed recordings by finding
- [X] T015 [P] Update ADR-0008 (format 6) and ADR-0009 (bus in every microservices style, units keep stores, member scale wins, arrow conventions)
- [X] T016 Open follow-up issues: replica sizing (Q9), zone membership (Q11), `readmodel from` on eventline, and saving only source text
- [X] T017 `node --test`; open the PR closing #12

## Dependencies

Phase 2 before all stories; US1 before US3 (microservices reuse the US1 drawing); US2 after US3 (requirements act on owned stores); US4 any time after Phase 2; Polish last.

Total: 17 tasks.
