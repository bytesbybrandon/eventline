# Tasks: Key services, workers and actors by @id

**Input**: `specs/011-id-keys/` (spec.md, plan.md)

Tests come first: each task that changes behavior follows the test that fails without it.
Paths are under `products/archline/`.

- [x] T001 Bench before: `node scripts/bench.js` three times; keep the tables for the PR
- [x] T002 Add the tests of User Stories 1 to 3 and FR-005 to `test/keys.test.js`; see them fail
- [x] T003 `src/domain/keys.js`: `idNamed` and `namedKey`, with budget blocks
- [x] T004 `src/adapters/eventline.js`: id keys for microservices, declared services, workers and actors (D1 to D4), shared ids keying nothing (D9, with its test first), the shared service id helper, the header comment
- [x] T005 Route `serviceKey`, `toGrouping`, `targetKey`, `runKey`, `primaryTarget`, the modules' `resolve`, `scale-below-load`, `workflowsIn`, the tenancy check and the edit helpers through `namedKey` with the draft's `ids`; test that findings with ids equal findings without
- [x] T006 `node --test` green; re-record `archline.json` and `projection-pin.json` with `UPDATE_GOLDEN=1`, diff, add 011-K1 to `DIFFERENCES` for `ids.each-kind` and `ids.renamed`, point the ported Dyad test at the id key
- [x] T007 Docs: ADR-0022, ADR-0020 consequence, ADR index, `docs/design/archline-extension.md`, `README.md`
- [ ] T008 Bench after, three times; root `npm test`, `npm run measure`, the app job; re-record pixel references only if the drawn output changed
- [ ] T009 Push, open the PR "Closes #266" with the bench tables and 011-K1, wait for CI and fix failures
