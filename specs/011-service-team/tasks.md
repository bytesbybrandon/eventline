# Tasks: Give a service a team that the diagrams, outputs and completion use

**Input**: `specs/011-service-team/`
**Tests**: in `test/cli-commands.test.js`, `test/diagram.test.js`, `test/app-complete.test.js` and `test/site.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` before changes; keep the bench table for the PR

## Phase 2: Foundational

- [X] T002 Add `serviceTeam(service)` (trimmed string team, or `''` for missing, bare or empty) and make `serviceAttributes` skip the `team` key, in `lib/summary.js`

## Phase 3: User Story 1 - Team in the diagrams (P1)

- [X] T003 [US1] Tests in `test/diagram.test.js`: for the SC-001 model, context shows `team payments` on Billing and `service` on Mailer; containers and dataflow each have exactly one Billing box with `team payments, runs every 1 days`, inside the system group in containers, and one Mailer box with `service`; Billing with `{ team }` and with `{ team: }` shows `service, runs every 1 days`; an undeclared scheduled worker keeps `runs <schedule>` in containers and `process, <schedule>` in dataflow; board, deployment and context map output for the model is unchanged
- [X] T004 [US1] Add `serviceSub(service, schedule)` and use it in `people()` in `lib/diagram/system.js`
- [X] T005 [US1] In the `containers` and `dataflow` worker loops, reuse the declared service's existing box, set its line with `serviceSub`, and add it to the system group in containers, in `lib/diagram/system.js`; update the performance annotations

## Phase 4: User Story 2 - Team in the outputs (P1)

- [X] T006 [US2] Tests in `test/cli-commands.test.js`: `actors` rows (lines 64 to 70) gain `team` after `scope`, Billing `team: payments` with `attributes: critical: true`; the TOON header and Billing row (lines 73 and 74); the only-services read (line 81); the `parse` table `services[2]{name,team,attributes}` (line 113); a bare and an empty `team` give a blank team and no `team` in `attributes`
- [X] T007 [US2] Add the `team` column after `scope` in `lib/commands/actors.js`
- [X] T008 [US2] Print `name, team, attributes` in the services table in `lib/commands/parse.js`

## Phase 5: User Story 3 - Team in the completion template (P2)

- [X] T009 [US3] Test in `test/app-complete.test.js` line 66: the `service` snippet inserts `service  { team: name }` with `caretOffset` 8
- [X] T010 [US3] Change the `service` snippet in `site/app/complete.js`

## Phase 6: Polish

- [X] T011 Make the FR-008 edits in `docs/ACTORS.md` (lines 40, 81, 83 and a Service attributes table) and `EVENTLINE-AXI.md` (lines 135 and 136); one sentence per line, no em dashes
- [X] T012 Run `node scripts/build-site.js`, `npm test`, `node scripts/bench.js` after changes, and the quickstart
- [X] T013 Refresh `.documentation/project.json` with the `docs-steward` skill in maintain mode, and write the PR body with both bench tables and the FR-010 release note; no version bump (the `docs-steward` baseline refresh was skipped, as in #93; the baseline was last refreshed on 2026-11-20)

## Dependencies

- T002 before T004, T007 and T008; T004 before T005; each test task before its implementation; polish last.
- US1, US2 and US3 are independent after T002.

Totals: 13 tasks; US1 3, US2 3, US3 2, setup, foundational and polish 5.
