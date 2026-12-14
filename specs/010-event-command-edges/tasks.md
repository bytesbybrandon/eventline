# Tasks: Draw event to command edges for on [...] reads

**Input**: `specs/010-event-command-edges/`
**Tests**: in `test/diagram.test.js`, the playground tests and `test/guarantee.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and record `node scripts/bench.js` before any change

## Phase 2: Foundational

- [X] T002 Tests: `decideLabel` gives no label for a plain fact, `*`, `window 1h`, `window currentMinute`, `as recent`, `*, window 1h, as recent`, and ignores `@fresh`, `@strong` and `@optional`, in `test/diagram.test.js`
- [X] T003 Add `decideLabel(f)` and the `placeDecides(g, h, cmds)` phase after `placePolicies` in `layoutBoard`, and stop building the checks part of the note in `placeCommands`, in `lib/diagram/board.js`

## Phase 3: User Story 1 - See what a command decides from on the board (P1)

- [X] T004 [US1] Tests in `test/diagram.test.js`:
  - a `decides` edge from an earlier command's event;
  - an edge from an event a policy starts on (an assumed or declared box);
  - no edge into a processor;
  - one edge per event read twice, labelled with "; ";
  - `n.checks` and the note hold only facts with no box, and the note is absent when every fact has a box;
  - twitter `likeTweet` keeps `tweet-exists (assumed)`, and `deleteTweet` gets an edge from `tweet-created`;
  - rate-limiter `makeRequest` gets edges from `user-auth-succeeded` and from `request-logged` labelled `*, window currentMinute`;
  - decides edges survive `showUnused: false`.
- [X] T005 [US1] Update the existing checks-note assertions in `test/diagram.test.js` to the shortened note
- [X] T006 [US1] Tests in `test/diagram.test.js`:
  - the SVG draws `decides` with `stroke-dasharray="1.5 3"` and reads keep `5 4`;
  - an event to the right uses the back-loop path;
  - a command's own event gets the return arrow on the right side;
  - the legend shows "dotted arrow = decides from (on [...])" only when such an edge exists, and the width fits it;
  - the `<desc>` link count includes the new edges, and the "2 links" case is unchanged.
- [X] T007 [US1] Draw `decides` edges in `renderBoard` (forward, back loop, own-event return), add the legend entry and widen the SVG, and remove the dead `given` branch, in `lib/diagram/svg.js`
- [X] T008 [US1] Test: in the playground, hovering a command lights the event it decides from and the command that recorded it, and the readout lists the event under "Fed by"; confirm `traceBoard` in `site/playground.js` needs no code change, else make the smallest one

## Phase 4: User Story 2 - Read how a fact is read from the edge (P2)

- [X] T009 [US2] Test: the board edge labels for a plain fact, a `*` fact, a windowed fact and an aliased fact render as edge text in the SVG, in `test/diagram.test.js`

## Phase 5: User Story 3 - Same reads in Mermaid, DOT and the data flow (P3)

- [X] T010 [US3] Tests in `test/diagram.test.js`:
  - `boardToGraph` gives `decides` the style `dotted`;
  - Mermaid writes `-.->` with one `linkStyle <indexes> stroke-dasharray:1.5 3` line whose indexes count only the edges written, and reads get no `linkStyle`;
  - DOT writes `style=dotted`;
  - the data flow `Event log -> command` edge is labelled with the events read;
  - the containers diagram is unchanged.
- [X] T011 [US3] Map `decides` to `dotted` in `boardToGraph` in `lib/diagram/board.js`
- [X] T012 [US3] Write dotted edges and the `linkStyle` line in `toMermaid`, and `style=dotted` in `toDot`, and update the budget comment's CC, in `lib/diagram/export.js`
- [X] T013 [US3] Label the data flow `Event log -> command` edge with `short(names, 2)` in `lib/diagram/system.js`

## Phase 6: Polish

- [X] T014 Replace the One rule bullet, the board bullet and its continuation in `docs/ARCHITECTURE.md` with the wording in FR-006
- [X] T015 Regenerate goldens with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js` and note each changed golden for the PR
- [X] T016 Run `node scripts/build-site.js`, `npm test`, `node scripts/bench.js` after, and the quickstart; refresh the P0 budget comments of the functions touched
- [ ] T017 Run the `docs-steward` skill in maintain mode for `.documentation/project.json` (deferred: its file-plan approval gate needs the owner; the baseline on main was already stale for `docs/ARCHITECTURE.md`)

## Dependencies

- T001 first.
- Tests come before their implementation: T002, T004 and T005 are written (and fail) before T003; T006 before T007; T010 before T011 to T013.
- T007 before T008 and T009; T011 before T012.
- Polish comes last; T015 runs after every code change.

Totals: 17 tasks: US1 has 5, US2 has 1, US3 has 4, and setup, foundational and polish have 7.
