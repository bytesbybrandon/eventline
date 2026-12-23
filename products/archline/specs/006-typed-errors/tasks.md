# Tasks: Typed service and unexpected errors

Each test task is committed failing before its fix task.
The document store and the site's storage notices are spec 007's.

- [X] T001 [US3] Failing tests in `test/result.test.js` for the shapes of `serviceError` and `unexpectedError` (FR-001), and that `fail` is unchanged
- [X] T002 [US3] Failing tests in `test/adapters.test.js`: a parser throwing a `TypeError` and a model translation cannot read give `UnexpectedError`; a real `ParseError` stays `eventline-dsl-invalid`
- [X] T003 [US3] Failing tests in `test/codec.test.js`: `requirements: [null]` gives `document-invalid` from `decodeDocument` and from `decodeShare`; a non-base64 link stays `document-unreadable`; a bad draft stays "cannot be drawn"
- [X] T004 [US1] Failing tests in `test/cli.test.js`: missing file and directory exit 74 with `file-unreadable` and no stack trace; forced throw exits 70 with `unexpected`; existing business tests still exit 1
- [X] T005 Commit T001 to T004 together; `node --test` shows only these failing
- [X] T006 [US3] `serviceError`, `unexpectedError` in `src/domain/result.js` and exports in `src/index.js`; T001 passes
- [X] T007 [US3] `importEventlineDsl` in `src/adapters/eventline.js`; T002 passes
- [X] T008 [US3] `decodeDocument` and `decodeShare` in `src/adapters/document-codec.js`; T003 passes
- [ ] T009 [US1] `bin/archline.mjs` file reads, exit codes and top-level catch; T004 passes
- [ ] T010 [US2] `site/app.js`: `parser-unavailable`, `window` `error` and `unhandledrejection` listeners; checked in Playwright
- [ ] T011 [P] Budget blocks on every FR-009 function: CC counted by hand, branch coverage from `node --test --experimental-test-coverage --test-reporter=lcov`
- [ ] T012 [P] Constitution IV (1.2.0), ADR-00XX, `docs/adr/README.md`, `docs/guardrails/ARCHITECTURE.md` (Patterns, default-ports waiver), `docs/guardrails/TEST-STRATEGY.md`, `docs/architecture/README.md`
- [ ] T013 `npm test` at the root; `git diff --exit-code test/golden/behavior.json`; PR closing #235 listing "no recording changes"
