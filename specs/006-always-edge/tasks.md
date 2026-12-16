# Tasks: Events recorded on every outcome with `--[always]-->`

**Input**: `specs/006-always-edge/` (spec.md, plan.md, research.md, data-model.md, contracts/parse-output.md, quickstart.md)
**Tests**: requested by SC-001 to SC-004; tests go in `test/always.test.js`.

## Phase 1: Setup

- [X] T001 Record the baseline with `node scripts/bench.js` into the scratch notes for the PR (no repository file)

## Phase 2: Foundational

- [X] T002 Add `always: null` to the command object and parse an edge whose guard is `always` into `data-model.md` Command.always (`{ emits, line }`) in `lib/parser.js` parseCommand, keeping it out of `branches`
- [X] T003 Add `Model.recordings(cmd)` per `data-model.md` Recording in `lib/model.js`, and use it for emittedBy with branch `'always'`

## Phase 3: User Story 1 - Write an event that every outcome records (P1)

**Goal**: long form, short form and any position parse to one always group.
**Independent test**: the navigation model parses with one always group and three branches.

- [X] T004 [US1] Test the navigation model, the short form, and the always edge placed last, in `test/always.test.js`

## Phase 4: User Story 2 - Clear errors for misuse (P1)

**Goal**: every FR-003 misuse fails on its line.
**Independent test**: six parse errors on the expected lines.

- [X] T005 [US2] Raise parse errors for a second always edge, `reject` after always, empty `[]` after always, `always` combined with other conditions, and a command whose only edge is always, per `data-model.md` Command validation, in `lib/parser.js` parseCommand
- [X] T006 [US2] Raise a parse error for a policy guard equal to or containing `always`, per `data-model.md` Policy rule, in `lib/parser.js` parsePolicy
- [X] T007 [US2] Test all six errors and their lines in `test/always.test.js`

## Phase 5: User Story 3 - Checks treat always events as recorded (P2)

**Goal**: findings match the repeated-event equivalent; refusing-only commands warn.
**Independent test**: compare check output of the navigation model and its repeated-event copy.

- [X] T008 [P] [US3] Switch `eventFields`, scenario emits, `knownPayload`, `unsourced-event-field` and the event contract to `Model.recordings` in `lib/rules/profile.js`, leaving `many-events` and `rejection-uncovered` on `branches`
- [X] T009 [P] [US3] Give `no-events` the message for a command whose branches all refuse while it has an always edge in `lib/rules/core.js`
- [X] T010 [US3] Test equal findings, `unsourced-event-field` on the always line, the refusing-only warning, unchanged `missing-default`, and `many-events` ignoring always, in `test/always.test.js`

## Phase 6: User Story 4 - Board, diagrams, outputs and editors (P2)

**Goal**: always events are drawn and colored.
**Independent test**: the board shows `navigation-attempted` once, marked `always`.

- [X] T011 [P] [US4] Merge always groups when commands are grouped, and use `Model.recordings` in emittedBy and hangEvents with `data-model.md` Board event node sub and edge label, in `lib/diagram/board.js`
- [X] T012 [P] [US4] Use `Model.recordings` in `eventsOf` in `lib/diagram/system.js`
- [X] T013 [P] [US4] Use `Model.recordings` in `lib/commands/commands.js` and `lib/commands/deps.js`
- [X] T014 [P] [US4] Color `always` like `default` in the `TOKEN` pattern in `site/playground.js` and the `clause` rule in `docs-site/src/code/eventline.tmLanguage.json`
- [X] T015 [US4] Test the board node and label, a system diagram, the `commands` output and both editor patterns in `test/always.test.js`

## Phase 7: User Story 5 - Docs (P3)

**Goal**: `always` is documented with a working example.
**Independent test**: the docs examples check passes on the new section.

- [X] T016 [US5] Document `always` under Guard Rules in `docs/LANGUAGE.md`: meaning, one-edge limit, refusal rule, short form, commands only, reserved word, with the navigation example

## Phase 8: Polish

- [X] T017 Regenerate guarantee goldens with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js` and confirm the only diff is `"always": null` on commands, per `contracts/parse-output.md`, in `test/fixtures/guarantee/`
- [X] T018 Bump `package.json` (and `package-lock.json`) to 1.9.0
- [X] T019 Run `node scripts/build-site.js` and `node scripts/build-rules-doc.js`, then `npm test`
- [X] T020 Run `node scripts/bench.js` and compare with T001
- [X] T021 Run the quickstart steps in `specs/006-always-edge/quickstart.md`

## Dependencies

- T002 and T003 block everything after them.
- US1 (T004) and US2 (T005 to T007) need only Phase 2.
- US3 and US4 need T003; their `[P]` tasks touch different files.
- US5 needs US1 and US2 so its example parses.
- Polish runs last.

## Parallel Examples

- US3: T008 and T009 together.
- US4: T011, T012, T013 and T014 together.

## Strategy

MVP is US1 plus US2: the notation parses and misuse fails loudly.
US3 and US4 make the rest of eventline agree; US5 documents it.

Totals: 21 tasks; US1 1, US2 3, US3 3, US4 5, US5 1; setup, foundation and polish 8.
