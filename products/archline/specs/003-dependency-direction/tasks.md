# Tasks: Fix the engine dependency direction

## Phase 1: Setup

- [ ] T001 [US1] Write `test/dependencies.test.js` per the spec's Layer rules and failure output; commit it failing on the current layout

## Phase 2: User Story 1 - The domain depends on nothing outside it (P1)

- [ ] T002 [US1] Create `src/domain/style.js` with the style constants; `src/domain/graph.js` imports and re-exports them
- [ ] T003 [US1] Create `src/domain/keys.js` with `elementKey`; `src/adapters/eventline.js` imports it
- [ ] T004 [US1] `git mv src/arch src/domain/arch`; update every import (domain, adapters, index, tests)

## Phase 3: User Story 2 - Nothing else changes (P1)

- [ ] T005 [US2] Confirm `test/golden/behavior.json` is unchanged and `src/index.js` exports the same names

## Phase 4: Polish

- [ ] T006 Update `docs/guardrails/ARCHITECTURE.md` (boundaries, remove Known violations) and `docs/architecture/README.md`
- [ ] T007 `node --test`; open the PR closing #4
