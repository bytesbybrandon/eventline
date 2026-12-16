# Tasks: List declared services in the actors and parse outputs and the model summary

**Input**: `specs/009-services-in-outputs/`
**Tests**: in `test/cli-commands.test.js` and `test/site.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` before changes

## Phase 2: Foundational

- [X] T002 Add `services` after `actors` in `summarize`, derive the `counts[N]` header in `countLines`, and add `serviceAttributes` in `lib/summary.js`

## Phase 3: User Story 1 - Services in actors (P1)

- [X] T003 [US1] Tests: actor rows gain `kind` and blank `attributes`; service rows follow with blanks and the attribute string (`critical: true` for a bare one); only services; empty output unchanged in TOON, text and JSON, in `test/cli-commands.test.js`
- [X] T004 [US1] Build actor and service rows in `lib/commands/actors.js`

## Phase 4: User Story 2 - Services in parse and the summary (P1)

- [X] T005 [US2] Tests: `counts[7]` with `services`, a `services[N]{name,attributes}` table after actors and before commands, none without services, in `test/cli-commands.test.js`
- [X] T006 [US2] Print the services table in `lib/commands/parse.js`
- [X] T007 [US2] Show `counts[7]` and a `services` line in `site/index.html`

## Phase 5: Polish

- [X] T008 Document the output in `EVENTLINE-AXI.md` and `docs/ACTORS.md`
- [X] T009 Version 1.11.0 in `package.json` and `package-lock.json`
- [X] T010 Run `node scripts/build-site.js`, `npm test` and the quickstart

## Dependencies

- T002 before T004 and T006; tests before their implementation; polish last.

Totals: 10 tasks; US1 2, US2 3, setup, foundational and polish 5.
