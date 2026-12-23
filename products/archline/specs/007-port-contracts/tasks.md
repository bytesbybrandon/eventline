# Tasks: Shared contract tests for archline's ports

**Input**: `specs/007-port-contracts/` (spec, plan)

Start after spec 006 (typed errors, #235) merges, so the storage failure uses its `ServiceError` from the first commit (FR-004).
Each test task for a behavior change is committed failing before the task that makes it pass (FR-009).

## Phase 1: Setup

- [ ] T001 Create `test/support/doubles.js` with `fixedClock`, `counterIds` and `inMemoryDocumentStore`, each with its limits comment

## Phase 2: User Story 1 - Every adapter passes its port's contract (P1)

- [ ] T002 [US1] Write `test/contracts/clock.js` and `test/contracts/ids.js` (spec US1 AC1, AC2, AC8) and run them in `test/ports.test.js` over `systemClock`, `fixedClock`, `uuidv7Ids` and `counterIds`; they pass as characterization tests (FR-009a)
- [ ] T003 [US1] Write `test/contracts/document-store.js` (spec US1 AC3 to AC7) and run it in `test/ports.test.js` over the web store with a Storage-shaped fake (including one whose `localStorage` read throws, for US2 AC3), the file store in a temporary folder and `inMemoryDocumentStore` with its failure option; commit failing
- [ ] T004 [US1] Add `src/adapters/document-store.js` (`webDocumentStore`, `fileDocumentStore`, with budget blocks; storage failures built with spec 006's `ServiceError`, never `fail()`) and export both from `src/index.js`
- [ ] T005 [US1] Show each suite failing once against a broken double (SC-002) and keep the output for the pull request

## Phase 3: User Story 2 - The site and the CLI save and load through the port (P1)

- [ ] T006 [US2] Add the CLI missing-file and directory tests to `test/cli.test.js` (spec US2 AC6, AC7) and the wiring check to `test/ports.test.js` (AC8); commit failing
- [ ] T007 [US2] Read documents through `fileDocumentStore(fs)` in `bin/archline.mjs`, mapping `ok(null)` to `document-missing`
- [ ] T008 [US2] Load and save the saved model through `webDocumentStore(() => localStorage)` in `site/app.js`, keeping today's notes
- [ ] T009 [US2] Open the site with `localStorage` throwing and with it allowed; record both in the pull request (SC-003)


## Phase 4: Polish

- [ ] T010 [P] New ADR for the document store and port contracts; update `docs/adr/README.md`, `docs/guardrails/ARCHITECTURE.md` (Boundaries, Waivers) and `docs/architecture/README.md`
- [ ] T011 Confirm `test/golden/behavior.json` is unchanged and `src/index.js` keeps every export (SC-004)
- [ ] T012 `node --test` in `products/archline` and the repository tests; open the PR closing #236
