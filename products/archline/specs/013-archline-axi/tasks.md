# Tasks: archline-axi, an agent-ergonomic CLI for archline

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [contracts/cli.md](./contracts/cli.md)

**Tests**: test-first; each test task fails before its implementation task.

## Phase 1: Setup

- [ ] T001 Copy `specs/068-frontline/examples/billing.dsl` and the walkthrough's `billing.arch` into `test/fixtures/cli/`, and the walkthrough into `specs/013-archline-axi/walkthrough.md`

## Phase 2: Tests first

- [ ] T002 [P] `test/output.test.js`: TOON and text tables and objects, quoting, empty tables, the absent text cell (FR-014)
- [ ] T003 [P] `test/cli.test.js`: package facts (FR-001 to FR-003, FR-005), invocation (FR-006 to FR-011), the error table (FR-012), each command's output (FR-015 to FR-024), SC-002, SC-003, SC-004, SC-006, against goldens in `test/fixtures/cli/golden/`
- [ ] T004 [P] `test/dependencies.test.js`: `bin` may import `bin` and `eventline-axi/node`; `appProblems` refuses `archline-axi/...` with renamed fixtures; a view importing `archline-axi` is refused by the app's lint rule; the #282 test retitled (FR-004)
- [ ] T005 Run the tests and confirm each new case fails for the reason it should

## Phase 3: User Story 1 and 2, the CLI (P1)

- [ ] T006 `bin/output.mjs`: the ESM port of eventline-axi's `lib/output.js`, with budget blocks (T002 passes)
- [ ] T007 `bin/cli.mjs`: command word, `parseArgs` per command, the invocation checks, `open` and `document`, the error table, the listing, home view, `draft` and `check`
- [ ] T008 `bin/archline-axi.mjs`: the `--version` fast path and the dynamic import of `cli.mjs`; delete `bin/archline.mjs`

## Phase 4: User Story 3 and 4 (P2)

- [ ] T009 `graph`, `metrics`, `rules` and `export` in `bin/cli.mjs` (T003 passes)

## Phase 5: Package and ripple

- [ ] T010 Remove `fileDocumentStore` from `src/adapters/document-store.js`, `src/index.js` and `test/document-store.test.js`, and the AC8 case from `test/ports.test.js`
- [ ] T011 `products/archline/package.json`: name `archline-axi`, version `0.1.0`, bin; the root `test/measure.test.js` tier line names `bin/cli.mjs`
- [ ] T012 The rename in `app/package.json`, `app/eslint.config.js`, `app/src/lib/engine.ts`, `app/src/lib/archline.ts`, `app/src/types/archline.d.ts`, `app/e2e/save-and-share.spec.ts`, `products/productline/package.json` and every `products/productline` import (T004 passes)
- [ ] T013 `npm install` at the root; keep only the five rename hunks of `package-lock.json`; restore file modes
- [ ] T014 Record the goldens from the real run; add the SC-002 timing step to `.github/workflows/ci.yml`

## Phase 6: Docs and governance

- [ ] T015 `ARCHLINE-AXI.md`, added to `DOCS` in `test/docs.test.js`; the README's CLI sections and the docs test's README check moved to `archline-axi`
- [ ] T016 `docs/architecture/README.md` line 15, `docs/guardrails/ARCHITECTURE.md` lines 26 and 39, ADR-0024 and its index entry, dated notes on ADR-0013 and ADR-0021
- [ ] T017 Constitution MINOR amendment 2.2.0 to 2.3.0 for principle III, with its sync report
- [ ] T018 docs-steward maintain: send the plan hash and exact edits to the team lead, wait for the owner's approval, then apply and set `.documentation/project.json`'s root back

## Phase 7: Verification

- [ ] T019 Root `npm test`, `npm run measure` in `products/archline`, the app's lint, type check and build
- [ ] T020 The walkthrough re-recorded from the real CLI on `test/fixtures/cli/billing.dsl`
- [ ] T021 After PRs 306 and 307 merge: merge `main`, re-record goldens and walkthrough, rerun T019, open the PR

## Dependencies

- T002 to T004 before T006 to T012.
- T011 and T012 before T013.
- T014 after T009 and T013.
- T018 after T015 to T017.
- T021 last.
