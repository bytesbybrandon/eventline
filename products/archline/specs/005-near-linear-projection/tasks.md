# Tasks: Keep projection near-linear

## Phase 1: Setup

- [X] T001 `npm install` at the worktree root; `node scripts/bench.js` three times on commit `1906230`, tables kept for the PR
- [X] T002 Move `scaled(n)` to `test/support/scaled.js`; `scripts/bench.js` imports it, and prints the 50x over 10x ratios (Q6)

## Phase 2: Tests first

- [X] T003 [US2] `test/projection-pin.test.js` and `test/golden/projection-pin.json`: hashes of `JSON.stringify(project(doc))`, without timeline `id` and `at`, for the 98 scenarios and the 10x and 50x bench documents in both topologies; commit passing on today's code
- [X] T004 [US1] `test/scaling.test.js`: array-work ratio per topology, at most 6 (FR-005); commit failing (today 21.0 and 23.2)
- [X] T005 [US3] `test/scaling.test.js`: no write to `g.nodes` or `g.edges` in `src/domain/` outside `graph.js` (FR-003); commit failing at `requirements.js:28`

## Phase 3: User Story 3 - The graph cannot drift from its index (P2)

- [X] T006 [US3] `scaleApi` drops replicas with `dropNode` in `src/domain/requirements.js`; T005 passes
- [X] T007 [US3] Index in `src/domain/graph.js` (`WeakMap`, rebuilt when an array changes identity); `addNode`, `addEdge`, `dropEdges`, `dropNode` keep it; export `node(g, id)`

## Phase 4: User Story 1 - Large models stay interactive (P1)

Each task: pin, goldens and the full suite green before the next.

- [X] T008 [US1] `ensureLoadBalancer`: `node(g, id)` and a hoisted `Set` of API ids
- [X] T009 [US1] Slow-reads rule: edges grouped once, `node(g, id)`, one `dropEdges` with a `Set`
- [X] T010 [US1] Traffic-burst rule: edges grouped by `to` once, `node(g, id)`, dropped writes as a `Set`
- [X] T011 [US1] `storeOwners` and `storeOf`: a `Map` from backend id to store
- [X] T012 [US1] `applyDraft`, `placeServices`, `addMicroservice`, `publish`, `addOutboxRelay`: hoist `apis(g)[0]` and the bus, read models by name in a `Map`, `node(g, id)`
- [X] T013 [US1] `project`: snapshot instead of `structuredClone` (Q1); T004 passes

## Phase 5: User Story 2 - Nothing archline draws changes (P1)

- [X] T014 [US2] Confirm `test/golden/behavior.json` is byte for byte unchanged (`git diff --exit-code`) and the pin matches; no new field in the view

## Phase 6: Polish

- [X] T015 Budget blocks on every touched P0 function (FR-007): CC counted by hand, branch coverage from `node --test --experimental-test-coverage --test-reporter=lcov` (Q3)
- [X] T016 `node scripts/bench.js` three times; SC-001 and SC-005 checked per run; both tables in the `PERFORMANCE-STANDARDS.md` appendix, audit row updated
- [X] T017 One Patterns line in `docs/guardrails/ARCHITECTURE.md`: graph changes go through `graph.js`
- [X] T018 `npm test` in `products/archline` and the root tests (`test/product-boundaries.test.js`); PR closing #225 with both bench tables
