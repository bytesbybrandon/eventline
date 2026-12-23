# Tasks: Shared contract tests for archline's ports

**Input**: `specs/007-port-contracts/` (spec, plan)

Spec 006 (typed errors, #235) merged as PR #238, so the storage failure uses its `serviceError` from the first commit (FR-004).
Each test task for a behavior change is committed failing before the task that makes it pass (FR-009).

## Phase 1: Setup

- [x] T001 Create `test/support/doubles.js` with `fixedClock` and `counterIds`, and `test/support/memory-store.js` with `inMemoryDocumentStore`, each with its limits comment

## Phase 2: User Story 1 - Every adapter passes its port's contract (P1)

- [x] T002 [US1] Write `test/contracts/clock.js` and `test/contracts/ids.js` (spec US1 AC1, AC2, AC8) and run them in `test/ports.test.js` over `systemClock`, `fixedClock`, `uuidv7Ids` and `counterIds`; they pass as characterization tests (FR-009a)
- [x] T003 [US1] Write `test/contracts/document-store.js` (spec US1 AC3 to AC7) and run it in `test/document-store.test.js` over the web store with a Storage-shaped fake (including one whose `localStorage` read throws, for US2 AC3, and one whose write throws `QuotaExceededError`), the file store in a temporary folder and `inMemoryDocumentStore` with its failure option
- [x] T004 [US2] Add the wiring check (spec US2 AC8) to `test/ports.test.js`
- [x] T005 Commit T001 to T004 with the document store suite and the wiring check failing
- [x] T006 [US1] Add `src/adapters/document-store.js` (`documentStore`, `webDocumentStore`, `fileDocumentStore`, with budget blocks; storage failures built with spec 006's `serviceError`, never `fail()`) and export them from `src/index.js`
- [x] T007 [US1] Show each suite failing once against a broken double (SC-002) and keep the output for the pull request

## Phase 3: User Story 2 - The site and the CLI save and load through the port (P1)

- [x] T008 [US2] Read documents through `fileDocumentStore(fs)` in `bin/archline.mjs`, mapping `ok(null)` and store failures to `file-unreadable`; `test/cli.test.js` passes unedited (FR-009b)
- [x] T009 [US2] Load and save the saved model through `webDocumentStore(() => localStorage)` in `site/app.js`, with the `#storage-warning` line in `site/index.html` (spec, Storage warning)
- [x] T010 [US2] Open the site with Playwright with storage allowed, blocked and full; record the result in the pull request (SC-003)

## Phase 4: Polish

- [x] T011 [P] ADR-00XX for the document store and port contracts; update `docs/adr/README.md`, `docs/guardrails/ARCHITECTURE.md` (Boundaries, Patterns, Waivers) and `docs/architecture/README.md`
- [x] T012 Confirm `test/golden/behavior.json` is unchanged and `src/index.js` keeps every export (SC-004)
- [x] T013 `node --test` in `products/archline` and the root `npm test`; open the PR closing #236
