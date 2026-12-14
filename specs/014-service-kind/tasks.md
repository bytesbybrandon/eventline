# Tasks: Define a service kind and check its values

**Input**: `specs/014-service-kind/`
**Tests**: in `test/rules.test.js`, `test/cli-commands.test.js`, `test/diagram.test.js` and `test/app-complete.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test`, `node scripts/bench.js` and the scratch `suggest` timing (R8) before changes; keep both tables for the PR

## Phase 2: Foundational

- [X] T002 Add frozen `SERVICE_KINDS = ['api', 'worker', 'scheduler', 'gateway']` to `lib/keywords.js` and re-export it from `lib/index.js`
- [X] T003 Add `serviceKind(service)` (trimmed string kind, or `''` for missing, bare or empty) and make `serviceAttributes` skip `kind` as well as `team`, in `lib/summary.js`

## Phase 3: User Story 1 - The check (P1)

- [X] T004 [US1] Tests in `test/rules.test.js`: for the SC-001 model exactly one `service-kind` warning, on Old's line, whose message names Old, quotes `internal` and lists `api, worker, scheduler, gateway`; `API` warns; each allowed value, a missing, a bare and an empty kind give no finding
- [X] T005 [US1] Add `serviceIssues(model)` with a budget block and append it in `check()` in `lib/rules/core.js`; update `check()`'s budget block
- [X] T006 [US1] Add the `attributes` category and the FR-011 `service-kind` entry to `lib/rules/catalogue.js`; run `node scripts/build-rules-doc.js`

## Phase 4: User Story 2 - The diagrams (P1)

- [X] T007 [US2] Tests in `test/diagram.test.js`: for the SC-001 model, context shows `api, team payments`, `worker`, `team finance` and `service` (Old); containers and dataflow show one Billing box with `api, team payments, runs every 1 days`; a no-team scheduled `scheduler` worker shows `scheduler, runs every 1 days`
- [X] T008 [US2] Put an allowed kind first in `serviceSub` in `lib/diagram/system.js`; update the budget blocks of `serviceSub` and `people`

## Phase 5: User Story 3 - The outputs (P1)

- [X] T009 [US3] Tests in `test/cli-commands.test.js`: `actors` rows and TOON header (lines 64 to 74) gain `component` after `team`; the two `parse` services assertions (lines 93 and 120) become `{name,team,component,attributes}`; a new test for the SC-003 model in TOON, text and JSON, with `internal` shown for Old, blank for Ledger and for bare and empty kinds, and no `kind` in any `attributes` cell
- [X] T010 [US3] Add `component` after `team` in `lib/commands/actors.js`
- [X] T011 [US3] Print `name, team, component, attributes` in the services table in `lib/commands/parse.js`

## Phase 6: User Story 4 - Completion (P2)

- [X] T012 [US4] Tests in `test/app-complete.test.js`: forced after `service B { kind: ` gives exactly `api, gateway, scheduler, worker`; unforced after `kind: s` gives exactly `scheduler`; after `actor U { kind: ` and outside braces no kind values; the `service` snippet stays `service  { team: name }`; the factory receives `SERVICE_KINDS` from `lib/keywords.js`
- [X] T013 [US4] Pass `SERVICE_KINDS` through the UMD factory, add `kindValues` and call it first in `suggest` in `site/app/complete.js`; update the budget block of `suggest`

## Phase 7: Polish

- [X] T014 Make the FR-012 edits in `docs/ACTORS.md`, `docs/LANGUAGE.md` and `EVENTLINE-AXI.md`; one sentence per line, no em dashes
- [X] T015 Run `node scripts/build-site.js`, `npm test`, `node scripts/bench.js` and the `suggest` timing after changes, and the quickstart
- [X] T016 Write the PR body with both bench tables, both `suggest` timings and the FR-014 release note; no version bump (the `docs-steward` baseline refresh was skipped, as in #91 and #93)

## Dependencies

- T002 before T003, T005, T008 and T013; T003 before T005, T008, T010 and T011; each test task before its implementation; polish last.
- US1 to US4 are independent after T003.
