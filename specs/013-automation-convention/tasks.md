# Tasks: Draw the to-do read model only under the Event Modeling rule sets

**Input**: `specs/013-automation-convention/`
**Tests**: in `test/diagram.test.js`, `test/cli-commands.test.js`, `test/playground.test.js`, `test/rules.test.js` and `test/guarantee.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and record `node scripts/bench.js` before any change

## Phase 2: Foundational

- [X] T002 Tests: `buildBoard` throws "Unknown profile" for an unknown rule set; a core board and an eventmodeling board of one model are different objects and each is reused on a second call (also with `showUnused: false`), in `test/diagram.test.js`
- [X] T003 Add the `profile` option to `buildBoard`, validate it against `PROFILES`, key the cache on rule set and `showUnused`, update the Caching budget line, and pass `todo` through `layoutBoard` and `placePolicies` to `gateOf`, in `lib/diagram/board.js`; pass `opts.profile` from `render` in `lib/diagram/index.js`

## Phase 3: User Story 1 - The core board draws only what the model states (P1)

- [X] T004 [US1] Tests in `test/diagram.test.js`:
  - twitter under core: no `implied:` node, a `triggers` edge `evt:tweet-liked -> pol:notification-worker`, processor column = event column + 1;
  - two policies on one event under core: no implied node, one `triggers` edge from the event to each processor;
  - an assumed trigger event under core: its box is drawn and the `triggers` edge starts from it;
  - a policy whose `from` read model is not fed by the trigger: `triggers` from the event plus a dashed `reads` from the read model;
  - a named policy under core: one unlabelled input edge from the event;
  - a fed `from`, a timer and a from-only policy: same nodes and edges under core and eventmodeling.
- [X] T005 [US1] Move the three old tests ("an event reaches an automation only through a read model", "two policies on one event share an implied read model; ...", "an event nobody records still reaches its automation through an implied read model") to `{ profile: 'eventmodeling' }`
- [X] T006 [US1] Under core, return the event box as the gate in `gateOf`, and draw an event gate's edge as `triggers` in `wireInputs`, in `lib/diagram/board.js`
- [X] T007 [US1] Tests: the legend lists "implied read model" only when the board has one, and "solid arrow from an event = starts an automation" only when an event-to-processor `triggers` edge exists; Mermaid and DOT of the core board have the solid event-to-processor edge and no implied node, in `test/diagram.test.js`
- [X] T008 [US1] Make both legend entries conditional in `renderBoard` in `lib/diagram/svg.js`

## Phase 4: User Story 2 - The Event Modeling board draws the to-do read model (P1)

- [X] T009 [US2] Tests: under `eventmodeling`, `slicerm` and `workshop` the twitter board has `implied:tweet-liked`, its `projects` and `reads` edges and the processor after it, in `test/diagram.test.js`; `render(..., { profile })` passes it through
- [X] T010 [US2] Tests in `test/cli-commands.test.js`: `diagram eventmodel -p eventmodeling` draws the implied read model and the default does not; `diagram` and `diagrams` with `-p nope` print one `error: Unknown profile` line and exit 1
- [X] T011 [US2] Add `-p, --profile` to `diagram` and `diagrams` in `bin/eventline-axi`; pass it in `run` and `runAll`, and check it before the loop in `runAll`, in `lib/commands/diagram.js`
- [X] T012 [US2] Pass `profile: pgProfile` in `renderOpts` in `site/playground.js`; move the click-to-source tie test to the eventmodeling rule set in `test/playground.test.js`

## Phase 5: User Story 3 - The rule says why (P2)

- [X] T013 [US3] Reword the reason and fix of `automation-reads-event` in `lib/rules/catalogue.js` and its message and comment in `lib/rules/profile.js`; update any test asserting the old text; run `node scripts/build-rules-doc.js`

## Phase 6: Polish

- [X] T014 Docs: `docs/ARCHITECTURE.md` (One rule bullet, implied read model bullets, the "no edge runs from an event into a processor" bullet), `docs/LANGUAGE.md`, `docs/EVENT-MODELING.md`, `docs/GLOSSARY.md` ("To-do read model"), `EVENTLINE-AXI.md` (option and line 96), board.js header and `needsImpliedReadModel` comments
- [X] T015 Run `node scripts/build-site.js`; update the home board alt text, `width` and `height` in `site/index.html`
- [X] T016 Regenerate goldens with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js` and note each changed golden for the PR
- [X] T017 Run `npm test`, `node scripts/bench.js` after, and the quickstart; refresh the P0 budget comments of the functions touched
- [ ] T018 Run the `docs-steward` skill in maintain mode for `.documentation/project.json` (deferred: its file-plan approval gate needs the owner, as in #103)

## Dependencies

- T001 first; T002 before T003.
- Tests come before their implementation: T004 and T005 before T006, T007 before T008, T009 and T010 before T011.
- T013 before T016; polish last; T016 runs after every code change.

Totals: 18 tasks: US1 has 5, US2 has 4, US3 has 1, and setup, foundational and polish have 8.
