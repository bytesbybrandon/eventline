# Tasks: One replica convention for every scaled tier

**Input**: `specs/012-replica-convention/` (spec.md, plan.md)

Tests come first: each task that changes behavior follows the test that fails without it.
Paths are under `products/archline/`.

- [x] T001 Bench before: `node scripts/bench.js` three times at `2c9b8e4`; keep the tables for the PR
- [x] T002 Add `test/replicas.test.js` with User Stories 1 and 2; see it fail
- [x] T003 `src/domain/graph.js`: `addScaled`, `apis()` without the sort, no `replica` field, budget blocks
- [x] T004 `src/domain/entry.js`: one `scaleApi` path (FR-001), zone copies through `addScaled` (D3), budget blocks
- [x] T005 `src/domain/data.js`, `src/domain/ops.js`, `src/domain/tenancy.js`: counts through `addScaled`, labels per D3, D5 and D6
- [x] T006 `src/domain/projection.js`: `metrics().replicas` from `instances`
- [x] T007 `node --test` green; re-record `archline.json` and `projection-pin.json`; `DIFFERENCES` items 012-R1 to 012-R4; ported Dyad tests
- [x] T008 App: `stackCopies`, the e2e specs of FR-008 (`tenancy.spec.ts` and the `operation-load.spec.ts` absence check included), typecheck and lint; pixel references re-recorded in Podman: no archline reference changed (the docs paragraph edit was reverted so the Dyad docs comparison holds)
- [x] T009 Docs: ADR-0023, ADR index, `docs/design/archline-extension.md` (the app's docs pages stay, FR-010)
- [ ] T010 Bench after, three times; root `npm test`, `npm run measure`
- [ ] T011 Push, open the PR "Closes #231" with the bench tables and the item list, wait for CI and fix failures
