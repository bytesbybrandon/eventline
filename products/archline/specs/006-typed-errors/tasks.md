# Tasks: Typed service and unexpected errors

Each test task is committed failing before its fix task.

- [ ] T001 [US3] Failing tests in `test/result.test.js` for the shapes of `serviceError` and `unexpectedError` (FR-001), and that `fail` is unchanged
- [ ] T002 [US3] Failing tests in `test/adapters.test.js`: a parser throwing a `TypeError` and a model translation cannot read give `UnexpectedError`; a real `ParseError` stays `eventline-dsl-invalid`
- [ ] T003 [US3] Failing tests in `test/adapters.test.js`: `requirements: [null]` gives `document-invalid` from `decodeDocument` and from `decodeShare`; a non-base64 link stays `document-unreadable`; a bad draft stays "cannot be drawn"
- [ ] T004 [US2] Failing tests in `test/storage.test.js`: `load` with nothing saved, a saved document, a refused document, a throwing read; `save` succeeding, `QuotaExceededError`, another throw, and a throwing `getStorage`
- [ ] T005 [US1] Failing tests in `test/cli.test.js`: missing file and directory exit 74 with `file-unreadable` and no stack trace; forced throw exits 70 with `unexpected`; existing business tests still exit 1
- [ ] T006 Commit T001 to T005 together; `node --test` shows only these failing
- [ ] T007 [US3] `serviceError`, `unexpectedError` in `src/domain/result.js` and exports in `src/index.js`; T001 passes
- [ ] T008 [US3] `importEventlineDsl` in `src/adapters/eventline.js`; T002 passes
- [ ] T009 [US3] `decodeDocument` and `decodeShare` in `src/adapters/document-codec.js`; T003 passes
- [ ] T010 [US2] `src/adapters/storage.js` and its export; T004 passes
- [ ] T011 [US1] `bin/archline.mjs` file reads, exit codes and top-level catch; T005 passes
- [ ] T012 [US2] `site/app.js` and `site/index.html`: store wiring, storage notice, `parser-unavailable`, window error listener; check by hand or Playwright with storage blocked and full (DevTools or a stubbed `Storage.prototype.setItem`)
- [ ] T013 [P] Budget blocks on every FR-009 function, coverage from `node --test --experimental-test-coverage`
- [ ] T014 [P] Constitution IV (1.2.0), new ADR, `docs/adr/README.md`, `docs/guardrails/ARCHITECTURE.md`, `docs/guardrails/TEST-STRATEGY.md`, `docs/architecture/README.md`
- [ ] T015 `npm test` in `products/archline` and the root boundary test; `git diff --exit-code test/golden/behavior.json`; PR closing #235 listing "no recording changes"
