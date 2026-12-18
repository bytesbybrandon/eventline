# Verification: archline, as of M3

One row per Must, frozen requirement, and NFR item. Evidence comes from the latest merged build. Rows for later milestones stay pending with their slice.

## Musts

| ID | Method | Evidence | Status |
|----|--------|----------|--------|
| R1 | test | `test/model.test.js` "creates single-server baseline" (local node --test 2026-12-09, CI run local-node-test-2026-12-09) | pass |
| R2 | test | `test/golden.test.js` recorded scenarios and determinism, `test/commands.test.js` refusals and invalid params (CI on PR #10, 2026-12-17) | pass |
| R3 | test | `test/import-eventline.test.js` imports twitter/rate-limiter/payment-webhook (local node --test 2026-12-09, CI run local-node-test-2026-12-09) | pass |
| R4 | demo | UI trace panel click shows source refs and highlights nodes (local smoke 2026-12-09) | pass |
| R5 | test | JSON export/import + hash share/localStorage implemented; manual local smoke (2026-12-09) | pass |
| S7 | test | metrics/goals/why+delta in reducer+UI (local node --test 12 pass 2026-12-10) | pass |

## Non-functional

| Item | Method | Evidence | Status |
|------|--------|----------|--------|
| Performance | test | local node --test 11 pass under 1s (2026-12-09, CI run local-node-test-2026-12-09) | pass |
| Security | test | DSL parsed via eventline-axi/no eval; invalid params rejected (local node --test 2026-12-09, CI run local-node-test-2026-12-09) | pass |
| Privacy | demo | localStorage-only by design; no network send (2026-12-09) | pass |
| Accessibility | demo | focus outlines/labels present; full canvas SR parity deferred per NFR (local smoke 2026-12-09) | pass |
| Globalization | demo | English UI, UTF-8, locale-neutral timestamps/IDs (per NFR deferral 2026-12-09) | pass |
| Compliance | demo | not applicable for local MVP (no PII/payments) | pass |
| Protocols | test | JSON/hash/file local flow (2026-12-09) | pass |
| Observability | demo | console/UI errors shown inline (local smoke 2026-12-09) | pass |
