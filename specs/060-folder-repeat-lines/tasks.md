# Tasks: Name both files and lines for repeated workers, events and flows in a folder model

**Input**: `specs/060-folder-repeat-lines/`
**Tests**: in `products/eventline/test/folder.test.js`; the single-file pins of US3 stay as they are.
Paths below are under `products/eventline/`.

## Phase 1: Setup

- [X] T001 Run `npm test` from the root and `node scripts/bench.js` on main, keeping the table and the bundle sizes

## Phase 2: User Story 1 - Find both declarations of a repeated worker, event or flow (P1)

- [X] T002 [US1] Tests: two-file folders for a worker, an event and a flow declared in both files, each checking the full message, `err.file` and `err.line`; plus a worker repeated in one file of a folder, in `test/folder.test.js`
- [X] T003 [US1] Add the optional `first` argument to `ParseError`; pass the first line from the worker, flow and event repeat errors; let `twice()` use it, in `lib/parser.js`
- [X] T004 [US1] Rewrite ` on line ${err.first}` (not followed by a digit) in `joined()` and remove the `shortcut:` comment, in `lib/folder.js`

## Phase 3: User Story 2 - Find the element a named policy clashes with (P1)

- [X] T005 [US2] Tests: two-file folders for a policy named like a command, a read model, a declared event and an event that is only recorded, each checking the full message, `err.file` and `err.line`, in `test/folder.test.js`
- [X] T006 [US2] Carry the clash line as `[text, line]` through `repeats()` and pass it to `ParseError`, keeping CC at 7, in `lib/parser.js`

## Phase 4: User Story 3 - Keep single-file messages (P1)

- [X] T007 [US3] Run the single-file pins unchanged: `test/workers.test.js`, `test/flows.test.js`, `test/parser.test.js`, `test/always.test.js`, and `test/guarantee.test.js` without `UPDATE_GOLDENS`

## Phase 5: Polish

- [X] T008 Update the Performance & Risk Budget notes of the changed functions if their measures change
- [X] T009 Run `node scripts/build-site.js`, `npm test` from the root, and report `site/eventline.js` and `site/diagrams.js` gzip sizes before and after
- [X] T010 Run `node scripts/bench.js` on the branch alternating with main
- [X] T011 Run the quickstart and keep the before and after `validate` output for the demo
- [ ] T012 Open the PR to `main` with both bench tables, the bundle sizes, the release note (patch) and a note that no golden changed; no version bump

## Dependencies

- Tests before their implementation (T002 before T003 and T004, T005 before T006); polish last.

Totals: 12 tasks; US1 3, US2 2, US3 1, setup and polish 6.
