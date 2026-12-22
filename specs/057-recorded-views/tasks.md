# Tasks: Draw read models nothing reads when their events are live

**Input**: `specs/057-recorded-views/`
**Tests**: in `test/diagram.test.js`, `test/workers.test.js` and `test/playground.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test`, `node scripts/bench.js` (three runs) and the prune micro-bench (three runs) on main, and record the bundle sizes

## Phase 2: User Story 1 - A state view nobody reads is drawn (P1)

- [X] T002 [US1] Tests in `test/diagram.test.js`: with `showUnused: false`, a read model fed by an event a command records, by an event a policy rule records, by one recorded and one unrecorded event, by a wildcard source of a recorded event, and by an event nothing records that starts a policy (Q2) is drawn; the six example read models are drawn
- [X] T003 [US1] Add `liveEvents(model)` with its budget block and make `unusedIds` read it in `lib/diagram/board.js`

## Phase 3: User Story 2 - Loose ends stay hidden (P1)

- [X] T004 [US2] Tests in `test/diagram.test.js`: a read model fed only by an event nothing records or reacts to, only by a dead `always` edge (Q1), or only by an `on [...]` check is hidden and drawn with `showUnused: true`; `UserProfile` in `twitter-pure.dsl` is hidden; rewrite "hides an unused read model by default" and "event consumed only by unused read model stays visible" so their hidden read model is fed by an event nothing records or reacts to
- [X] T005 [US2] Rename the test "hiding unused elements hides an unused declared worker" in `test/workers.test.js` and the header comment of `test/board-crossings.test.js` to loose ends

## Phase 4: User Story 3 - The toggle says what it hides (P2)

- [X] T006 [US3] Test in `test/playground.test.js`: both `site/index.html` and `site/app/index.html` label `#pg-show-unused` "Show loose ends"
- [X] T007 [US3] Change the label in `site/index.html` and `site/app/index.html`

## Phase 4b: User Story 4 - A read model sits after the event a policy starts on (P2)

- [X] T012 [US4] Tests in `test/diagram.test.js`: `Payments` sits right of `evt:payment-received` with a `projects` arrow and no `from` note, shown and hidden; a source with no box keeps its note; update the declared-event note test and the `assumedTriggerProjectsLeft` probe, whose trigger event is now an original box before `V`, not a repeat
- [X] T013 [US4] Place the trigger event before an unfed read model in `placeViews`, take a column for it in `triggerEvent`, and leave boxed sources out of `viewNotes` in `lib/diagram/board.js`

## Phase 5: Polish

- [X] T008 Update `docs/LANGUAGE.md`, `docs/ARCHITECTURE.md` (define loose ends and live events) and `PERFORMANCE-STANDARDS.md` to name loose ends, and `EVENTLINE-AXI.md` for the US4 placement, through the docs-steward skill in maintain mode, and keep `.documentation/project.json`'s root `"."`
- [X] T009 Run `node scripts/build-site.js`, measure both bundles, and stop if `site/eventline.js` passes 62,500 bytes gzip
- [X] T010 Run `node scripts/bench.js` and the prune micro-bench after (three runs each), `npm test`, and the quickstart
- [X] T011 Demo: a `.dsl` model with a recorded state view nobody reads, a read model fed only by an event nothing records or reacts to, and an unused worker, `plan.json`, and a board screenshot of the branch's playground with the toggle off

## Dependencies

- T001 first; tests before their implementation (T002 and T004 before T003, T006 before T007); T009 after T003 and T007; polish last.

Totals: 13 tasks; US1 2, US2 2, US3 2, US4 2, setup and polish 5.
