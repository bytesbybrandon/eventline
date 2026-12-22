# Feature Specification: Draw read models nothing reads when their events are live

**Feature Directory**: `specs/057-recorded-views`

**Created**: 2026-12-21

**Status**: Clarified

**Input**: User description: "Issue #212 (https://github.com/bytesbybrandon/eventline/issues/212): the playground board hides unused elements unless Show unused elements is ticked, and that box is off by default. A read model counts as unused when no command or policy reads it and no trigger reaches it (`unusedIds` in `lib/diagram/board.js`). That hides state views that exist only to show information on a screen, which are deliberate parts of a design. A read model built from at least one event the model records (by a command or a policy) is always drawn, whether or not anything reads it. A read model built only from events nothing records stays a loose end and is hidden with the other unused elements, as are declared workers no policy runs. The playground toggle is renamed to Show loose ends. No rule warns about a read model nothing reads. The command line already draws every element by default, so its output does not change."

What main does today, measured on the examples with the board built as the playground builds it by default (`showUnused: false`):

- `unusedIds` hides every read model that no command or policy reads with `from [...]` and that has no `@trigger`, whatever feeds it.
- Six read models in the examples are hidden although a command or policy records an event they fold: `InvoiceStatus` (`billing.dsl`), `PaymentStatusView` (`payment-webhook.dsl`), `UserQuota` (`rate-limiter.dsl`), `Matches` (`swipe-right.dsl`), `UserTimeline` and `TweetDetails` (`twitter-pure.dsl`).
- One is hidden and fed only by events nothing records: `UserProfile` (`twitter-pure.dsl`, from `user-created` and `user-updated`).
- The playground checkbox reads "Show unused elements" in `site/index.html` and `site/app/index.html`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A state view nobody reads is drawn (Priority: P1)

A modeler writes a read model that only shows information on a screen, such as `InvoiceStatus` folded from `invoice-opened`, which a command records.
No command or policy reads it, and the playground board draws it with the loose ends hidden.

**Why this priority**: this is the issue: a deliberate part of the design disappears from the default board.

**Independent Test**: Build the board with `showUnused: false` on a model with one command that records an event and one read model that folds it and that nothing reads.

**Acceptance Scenarios**:

1. **Given** a command records `order-placed` and `readmodel NeverRead(item) = [order-placed]` is read by nothing, **When** the board is built with `showUnused: false`, **Then** `view:NeverRead` is drawn, with its arrow from `evt:order-placed`.
2. **Given** a policy rule records `invoice-sent` and a read model folds `invoice-sent` and nothing reads it, **When** the board is built with `showUnused: false`, **Then** the read model is drawn.
3. **Given** a read model folds one recorded event and one event nothing records, **When** the board is built with `showUnused: false`, **Then** the read model is drawn.
4. **Given** nothing records `payment-received`, a policy starts from it (`payment-received { id } -> ...`) and a read model folds only `payment-received`, **When** the board is built with `showUnused: false`, **Then** the read model is drawn (Q2).
5. **Given** the six example read models listed above, **When** each example's board is built with `showUnused: false`, **Then** each is drawn.

---

### User Story 2 - Loose ends stay hidden (Priority: P1)

A read model fed only by events nothing records or reacts to, and a declared worker no policy runs, describe nothing that happens in the model, so the default board leaves them out.

**Why this priority**: the toggle keeps its purpose; only what it hides changes.

**Independent Test**: Build the board with `showUnused: false` on a model with a read model fed only by an event nothing records or reacts to, and a declared worker no policy runs.

**Acceptance Scenarios**:

1. **Given** `readmodel Profiles(id) = [user-created]` where nothing records `user-created`, no policy starts from it and nothing reads `Profiles`, **When** the board is built with `showUnused: false`, **Then** `view:Profiles` is not drawn; with `showUnused: true` it is.
2. **Given** `worker idle` and no policy runs `idle`, **When** the board is built with `showUnused: false`, **Then** `pol:idle` is not drawn, as on main.
3. **Given** `UserProfile` in `twitter-pure.dsl`, **When** its board is built with `showUnused: false`, **Then** it is not drawn.
4. **Given** `user -> close(id) -[default]-> reject CLOSED` with `--[always]--> [closed { id }]`, and a read model folds only `closed`, **When** the board is built with `showUnused: false`, **Then** the read model is not drawn, because that always edge can never run (Q1).
5. **Given** a read model fed only by an event a command checks with `on [...]` and nothing records, **When** the board is built with `showUnused: false`, **Then** the read model is not drawn.
6. **Given** a read model fed only by events nothing records or reacts to, that a command reads with `from [...]`, or that has a `@trigger`, **When** the board is built with `showUnused: false`, **Then** it is drawn, as on main.

---

### User Story 3 - The toggle says what it hides (Priority: P2)

The playground checkbox reads "Show loose ends".

**Why this priority**: the old label promises every unused element, and after this change a read model nothing reads can be drawn with the box off.

**Independent Test**: Open the playground and read the label; tick it and see a loose end appear.

**Acceptance Scenarios**:

1. **Given** the playground page and the app page, **When** they load, **Then** the checkbox label reads "Show loose ends" and the box is off unless the browser remembered it on.
2. **Given** the box is ticked, **When** the board redraws, **Then** loose ends are drawn, as the old box drew unused elements.

### User Story 4 - A read model sits after the event a policy starts on (Priority: P2)

A read model fed only by an event nothing records but a policy starts on, such as `Payments` from `payment-received`, now appears on the default board, so it must read as fed by that event.

**Why this priority**: added by the owner after the demo: on main the event box sat to the read model's right and the read model carried a `from payment-received` note with no arrow, so it looked unconnected.

**Independent Test**: Build the board for `payment-received { id } -> billing -> confirm(id)` with `readmodel Payments(id) = [payment-received]`.

**Acceptance Scenarios**:

1. **Given** that model, **When** the board is built, with loose ends shown or hidden, **Then** `evt:payment-received` sits in a column left of `view:Payments`, a `projects` arrow runs from it to `view:Payments`, and `view:Payments` has no `from ...` note.
2. **Given** a read model read by a command, fed only by an event a policy starts on (the `assumedTriggerProjectsLeft` probe in `test/diagram.test.js`), **When** the board is built, **Then** the event's box sits just before the read model, which still sits just before its reader (#205), and neither is repeated.
3. **Given** a read model fed only by a declared or assumed event that has no box, **When** the board is built, **Then** it keeps its `from ...` note, as on main.
4. **Given** every example, the guarantee models and the probes, **When** their boards are built under every rule set with loose ends shown and hidden, **Then** no arrow runs back in time and the crossing checks pass.

### Edge Cases

- A read model's sources are always event facts: the grammar (`read_model` in `docs/LANGUAGE.md`) has no form that builds a read model from another read model, and a source that happens to share a read model's name is an event name, recorded or not like any other event.
- An event only an `always` edge records, on a command where that edge can never run because every outcome refuses, is not recorded (Q1): it has the meaning of `Model.recordedEvents`, which the `no-events` rule uses.
- An event that arrives from outside the model: a command whose actor is external (`stripe-webhook -> ingestCharge(...)`) is a command, so the events it records count as recorded.
  An event nothing records but that starts a policy (`payment-received { id } -> ...`) counts too (Q2): the model treats it as real.
- A wildcard source (`pair-matched*(swiperId)`) is live exactly when its event is live, like a plain source; `Matches` and `UserTimeline` in the examples depend on it.
  A bare `*` source is a parse error, so there is no other wildcard form.
- An event that a command only checks with `on [...]` is neither recorded nor reacted to by a policy, so it alone does not keep a read model drawn.
- A declared event (`event x { ... }`) is live only when something records it or a policy starts from it; a declaration alone records nothing.
- A scenario's `given [...]` and `then [...]`, and annotations, record nothing, as `Model.isUsed` already says.
- The owner's Mnemo model (two read models, two workers) hides nothing on main and nothing under this rule: both read models are read.
- Two read models with one name in two contexts are two boxes (#51); each is judged by its own sources.
- An event box fed into a hidden read model stays drawn, as on main (`test/diagram.test.js`, "event consumed only by unused read model stays visible").
- The implied to-do read model under the Event Modeling rule sets is not a `readmodel` statement, and is never hidden, as on main.

## Clarifications

### Session 2026-12-21

- Q1: Does an event recorded only by an `always` edge that can never run (every branch refuses and one of them is the default) count as recorded? → A: No. It has the meaning of `Model.recordedEvents`, which the `no-events` rule uses, so a read model fed only by it stays a loose end.
- Q2: Does an event nothing in the model records, but that starts a policy (an event from outside the model), count for a read model fed by it? → A: Yes. The model treats it as real, so the read model is drawn; a loose end is a read model fed only by events nothing records and nothing reacts to.
- Q3: Is the release a patch or a minor version? → A: Minor.
- Q4: Do the option `showUnused`, the element id `pg-show-unused` and the storage key `eventline.showUnused` keep their names? → A: Yes; only the label changes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: With `showUnused: false`, the board MUST draw every read model with at least one live source event.
  An event is live when a command can record it (`Model.recordedEvents`: a branch that does not refuse, or an `always` edge that can run), a policy rule records it, or it starts a policy (Q1, Q2).
  The live set MUST be built from `Model.recordedEvents` of each command, plus the events of each policy rule, plus each policy's trigger event; never from `event.emittedBy` or `Model.isUsed`, which also count a dead `always` edge, and `Model.isUsed` counts `on [...]` checks and read model sources too.
  It MUST live in its own small helper, `liveEvents(model)` in `lib/diagram/board.js`, with its own performance budget block, because `unusedIds` is already over its cyclomatic and CRAP budgets; `unusedIds` only asks the helper's set whether a source is live.
- **FR-002**: With `showUnused: false`, the board MUST hide a read model when nothing reads it with `from [...]`, it has no `@trigger`, and none of its source events is live (FR-001).
- **FR-003**: With `showUnused: false`, the board MUST hide a declared worker no policy runs, as on main.
- **FR-004**: A read model's box is drawn when any read model of that box id is drawn by FR-001, is read, or has a `@trigger`, as `unusedIds` judges reads today.
- **FR-005**: With `showUnused: true`, and in every CLI output, the board MUST be unchanged: the CLI already draws every element.
- **FR-006**: No rule is added or changed; `validate` output MUST be unchanged for every model.
- **FR-007**: The playground checkbox in `site/index.html` and `site/app/index.html` MUST read "Show loose ends".
  Its id `pg-show-unused`, the library option `showUnused` and the browser storage key `eventline.showUnused` stay as they are, so a browser that remembered the box on keeps it on.
- **FR-008a**: `docs/ARCHITECTURE.md` (The board) MUST define loose ends and live events as FR-001 to FR-003 state them, and the `docs/LANGUAGE.md` worker paragraph MUST link to that definition (owner: the docs must describe the new behaviour correctly).
- **FR-008**: The comment and performance budget block of `unusedIds` in `lib/diagram/board.js` MUST describe the new rule, and these MUST name loose ends in place of unused elements or unused read models:
  - `docs/LANGUAGE.md`, the worker paragraph's "hidden with other unused elements";
  - `docs/ARCHITECTURE.md`, the crossings test line "with unused read models shown and hidden";
  - `PERFORMANCE-STANDARDS.md` line 118, the board row's "with unused read models hidden";
  - the header comment of `test/board-crossings.test.js` ("with unused read models shown and hidden");
  - the title of the `test/workers.test.js` test "hiding unused elements hides an unused declared worker".
  Docs keep one sentence per line and no em dashes.
- **FR-008b**: In `placeViews`, a read model that no boxed event feeds and that a policy's trigger event feeds MUST get that event's box placed just before it (a column inserted at its place, the event in the event row there), with a `projects` arrow, before the policies are placed; the policy then finds the box.
  `viewNotes` MUST leave out of the `from ...` note a source that has a box.
  `EVENTLINE-AXI.md`, which describes board order, MUST say so, through the docs-steward plan.
- **FR-009**: `unusedIds` is P0: `node scripts/bench.js` before and after, three runs each.
  The bench draws boards with every element shown, so it never calls `unusedIds`; a micro-benchmark MUST also time the call `buildBoard(model, { showUnused: false })` on the bench's 1x, 10x and 50x models, before and after.
  Each timed run MUST use a freshly parsed model whose full board was built first with `buildBoard(model)`, so the timed call misses the per-model cache and measures `pruneBoard` with `unusedIds`.
  Both tables (medians of three runs) go in the PR, and no cell may be more than 5% slower.
- **FR-010**: `site/eventline.js` MUST stay at or under 62,500 bytes gzip and `site/diagrams.js` at or under 8,500, measured as `test/site.test.js` does: `zlib.gzipSync` of the whole file after `node scripts/build-site.js`; the PR reports both.
  Main is at 62,087 bytes, so the change has about 413 bytes; if it does not fit, work stops and the owner is told at the build gate, without raising the budget (#213 frees room).
- **FR-011**: Changed tests MUST be listed in the PR: `test/diagram.test.js` "hides an unused read model by default" (its `NeverRead` is fed by a recorded event, so it becomes a loose end fed by an event nothing records or reacts to) and "event consumed only by unused read model stays visible" (same change).
- **FR-012**: The release is a minor version (Q3), with a release note in the PR body; the version is set at merge.

### Key Entities

- **Live event**: an event a command can record, a policy rule records, or that starts a policy.
- **Loose end**: a read model that nothing reads, that no trigger reaches and that no live event feeds; or a declared worker no policy runs.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The six example read models listed above are drawn on the default playground board, and `UserProfile` is not.
- **SC-002**: Every board built with `showUnused: true`, every CLI output and every `validate` result is unchanged on every model in the repository.
- **SC-003**: `site/eventline.js` stays at or under 62,500 bytes gzip and `site/diagrams.js` at or under 8,500, and the P0 tables show no cell more than 5% slower.
  Approved exception (owner decision during implementation): the step that hides loose ends, timed as `buildBoard(model, { showUnused: false })` on a model whose full board is cached, is about 25 to 45% slower, measured alternating main and branch, three runs each: 0.011 to 0.014 ms at 1x, 0.055 to 0.080 ms at 10x, and 0.30 to 0.37 against 0.50 to 0.55 ms at 50x.
  It is the new `liveEvents` pass, about 0.15% of the 50x edit loop (127 to 140 ms); `bench.js`, which never hides loose ends, shows every cell level with main.
- **SC-004**: `npm test` passes from the root.

## Assumptions

- Only the label of the playground toggle changes; the owner keeps no backward compatibility, so the option, element id and storage key could be renamed, but they stay because renaming them is not simpler or clearer for a reader of the docs.
- No guarantee golden changes: the guarantee fixtures are built with every element shown.
