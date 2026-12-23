# Tasks: One slice per command

**Input**: `specs/008-command-slices/` (spec, plan)

Each scenario file is committed failing before the task that adds its slice (FR-007).

## Phase 1: Setup

- [x] T001 Run `node scripts/bench.js` three times at the merge base (`332f596` today) and keep the output (FR-011)
- [x] T002 Measure `src/domain/decider.js` with ESLint 9's `complexity` rule and record the before numbers (`decide` 30, `decideGroup` 11, `evolve` 11)

## Phase 2: Tests first

- [x] T003 [US1] Write the eleven files in `test/commands/` (spec US1 AC1 to AC4), moving every test of `test/commands.test.js` and the command tests of `test/decider.test.js`, then remove `test/commands.test.js`
- [x] T004 [US2] Add the routing and unknown-type tests to `test/decider.test.js` (spec US2 AC3, AC4)
- [x] T005 Write the scratchpad matrix check and record the merge base's output (FR-005)
- [x] T006 Commit T003 and T004 with the scenario files and the routing test failing

## Phase 3: User Story 1 and 2 - Slices and dispatcher

- [x] T007 [US1] Add `src/domain/commands/services.js` and the eleven slices, code moved verbatim, `group-services.js` split into ordered checks
- [x] T008 [US2] Reduce `decide` to the `Map` dispatcher, re-export the event constants from `decider.js`
- [x] T009 Run the matrix check again and confirm identical output (SC-002); confirm `git diff $(git merge-base origin/main HEAD) -- test/golden` is empty (SC-003)
- [x] T010 Measure CC and branch coverage and write the budget blocks on `decide` and every decision (FR-010, SC-001)

## Phase 4: Polish

- [x] T011 Run `node scripts/bench.js` three times after the change (FR-011, SC-004)
- [x] T012 [P] ADR-0014; update `docs/adr/README.md`, `docs/guardrails/ARCHITECTURE.md` (Boundaries) and `docs/architecture/README.md` (Durable boundaries)
- [x] T013 `node --test` in `products/archline` and the root `npm test`; open the PR closing #237 with both bench tables, the matrix result and the measured numbers
