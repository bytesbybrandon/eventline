# Feature Specification: Board arrows touch only their two ends, and arrow labels sit clear of arrows and boxes

**Feature Directory**: `specs/020-board-crossings`

**Created**: 2026-12-14

**Status**: Approved

**Input**: User description: "Issue #102 (https://github.com/bytesbybrandon/eventline/issues/102): on the event model board, arrows are drawn through boxes that are not their ends, and a guard label sits on top of an arrow. Reproduce with the policies example from docs/LANGUAGE.md (`NotifyLiker`, `ShipOrders`, `NightlyReport`). An arrow should only touch the two boxes it joins, and a label should not sit on a line. Either route arrows around boxes in their way, or place boxes so no arrow has to pass through one. Accept when: no arrow on the board crosses a box other than its two ends, for this model and every shipped example; guard labels do not overlap arrows or boxes; a test fails if a future change brings either back."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Follow an arrow from its source to its target without it passing through another box (Priority: P1)

A modeler draws the board for the issue's policies model.
Today, under `workshop`, the arrow from `tweet-liked` up to its implied read model runs under `shipOrder()` and leaves by its right side, so it reads as `shipOrder() -> tweet-liked`.
Under every rule set the `[default]` arrow from `NotifyLiker` to `recordLike()` runs behind `sendLikeNotification()`, so `recordLike()` looks reached from `sendLikeNotification()`.
After this change each arrow touches only the two boxes it joins, and runs clear of the notes under boxes and of boundary brackets and their labels.

**Why this priority**: an arrow through a third box states a link the model does not state, which breaks the One rule in `docs/ARCHITECTURE.md`.

**Independent Test**: Draw the board for the issue's model, every example and every guarantee model under every rule set, and check that no arrow's drawn path enters a box other than its two ends.

**Acceptance Scenarios**:

1. **Given** the issue's model under `workshop`, `eventmodeling` or `slicerm`, **When** the board is drawn, **Then** the arrow from `tweet-liked` to its implied read model does not enter `shipOrder()`.
2. **Given** the issue's model under any rule set, **When** the board is drawn, **Then** the `[default]` arrow from `NotifyLiker` to `recordLike()` does not enter `sendLikeNotification()`.
3. **Given** any example or guarantee model under any rule set, **When** the board is drawn, **Then** no arrow enters a box other than its two ends, no arrow runs through a note under a box, no arrow runs through a boundary bracket's label, and an arrow crosses a bracket's outline only when exactly one of its ends lies inside the bracket, and then once.

---

### User Story 2 - Read an arrow's label without a line running through it (Priority: P1)

A modeler reads the guard `userId != ownerId` on the arrow from `NotifyLiker` to `sendLikeNotification()`.
Today the label sits at the middle of a diagonal curve, so the curve runs through the text.
After this change the label sits clear of every arrow, its own included, every box, every note, every boundary bracket and its label, and every other arrow label.

**Why this priority**: a guard is how the board shows which branch a policy takes; text with a line through it is hard to read.

**Independent Test**: Draw the same boards and check that no arrow label's text box meets an arrow's path, a box, a note, a bracket outline, a bracket label or another arrow label.

**Acceptance Scenarios**:

1. **Given** the issue's model, **When** the board is drawn, **Then** the label `userId != ownerId` meets no arrow and no box.
2. **Given** any example or guarantee model under any rule set, **When** the board is drawn, **Then** no arrow label of any kind (FR-002) meets an arrow, a box, a note, a bracket outline, a bracket label or another arrow label.
3. **Given** an arrow with a label and a horizontal run, **When** the board is drawn, **Then** the label sits above that run as FR-002 places it.

---

### User Story 3 - A test catches a regression (Priority: P2)

A contributor changes placement or drawing code and an arrow crosses a box again, or a label lands on a line.
A test fails and names the model, the rule set, the arrow and the box or label.

**Why this priority**: the issue asks for it, and board layout changes often (#103, #104, #106 all reshaped it since 1.10.0).

**Independent Test**: Break the routing on purpose and see the test fail with a message naming the arrow and the box.

**Acceptance Scenarios**:

1. **Given** a change that draws an arrow through a box, **When** `npm test` runs, **Then** a test fails naming the model, the rule set, the arrow and the box.
2. **Given** a change that draws a label on a line or a box, **When** `npm test` runs, **Then** a test fails naming the label.

---

### Edge Cases

- A command's own event hangs under it with a `tree` line down its left side, and a `decides` return arrow runs up its right side (`returnPath`); neither crosses anything today, and both must still not.
- A read model's `reads` elbow starts at the read model's top centre; when the target sits in the same row the elbow starts inside its own source box and the label (`fresh 24h`, `fresh 5s`) is drawn on that box.
- Some crossings only clip a corner: `payment-captured -> PaymentStatusView` under `core` passes about 5 px inside the bottom right corner of `ingestCharge()`. The check needs a stated tolerance so a curve grazing a corner counts the same way every time.
- A box's drop shadow (commands) sits 3 px right and down of its outline; the check uses the outline.
- Repeats (`↻`, #106) are boxes like any other: today 3 `reads` arrows under `core` pass through one.
- Several arrows may need the same gap between columns or lanes: each gets its own track, and the gap grows when its tracks do not fit (FR-003, FR-004).
- Arrows leaving one box, such as a named policy's results or an event feeding a read model and a command, share the stub from the box's side into the gap and part at the first bend (FR-003).
- Several arrows entering one box side get their own entry points, so their last runs do not overlap (FR-003).
- An arrow between neighbouring boxes in one row, with nothing between them, stays a straight line, and its label sits above it in the gap (FR-002).
- An actor's arrow into its own command runs straight down in their column with no horizontal run, so its trigger label sits beside it (FR-002).
- A command's `tree` line runs down from its bottom left corner, through the notes under it today; the notes move right so the line clears them (FR-011).
- A boundary bracket can enclose a box that is not its member, because it spans its members' columns; an arrow to such a box counts it as inside (FR-001).
- A bracket label sits 5 px above the bracket's top edge, in the space above the top row it encloses.
- Notes under boxes (`checks ...`, `from ...`, `read in ...`, `rejects ...`) and boundary bracket labels are text too, and arrows and labels keep clear of them (FR-001, FR-002).
- Arrows crossing other arrows are not in the issue and stay allowed.

## Clarifications

### Session 2026-12-14

- Q: How are crossings removed: route arrows around boxes, place boxes so no arrow needs to pass through one, or a mix? → A: Route arrows in the gaps. Lines run up and down in the gaps between columns and across in the gaps between lanes and rows, and enter their target from the side. Box placement is unchanged, so the board's columns, rows and the guarantee goldens stay as they are.
- Q: Which arrow labels does the rule cover, and where do they go? → A: Every arrow label, not only guards: guard, trigger, decides and read labels. Each sits just above its arrow's horizontal run, clear of every arrow, its own included, every box and every other arrow label.
- Q: May the board grow wider or taller? → A: Yes, both, only as much as the routes and labels need. Today's gaps (48 px between columns, 28 px between rows in a lane) are the minimum, so a board with nothing to avoid keeps today's size.
- Q: What does the regression test cover? → A: The issue's model, every example and every guarantee model, under all four rule sets, with `showUnused` on and off. It checks that no arrow enters a box other than its ends, with a 2 px tolerance for corner grazes, and that no arrow label meets an arrow, a box or another label. It reads the geometry from a function `renderBoard` itself uses, not by parsing the SVG.
- Q: May two arrows share a stretch of line? → A: No. Each arrow gets its own track a few px apart, except that arrows leaving the same box may share their first run, as a fan-out.

### Spec review 2026-12-15

- Owner decision, widening the Q4 answer: routes and arrow labels also avoid the notes under boxes and boundary brackets and their labels, and the test checks those too (FR-001, FR-002, FR-005, SC-003).
- Reviewer fixes folded in: every label kind is named, including `invokes` and `emits` argument labels and `may be empty` (FR-002); entry sides for a target in a later column, the same column and the same row (FR-003); the geometry function is named and label width has a source, with the halo counted (FR-002, FR-005); the `docs-steward` refresh is dropped, deferred to #97 (FR-010); "just above" has a distance and the run that takes the label is named (FR-002); track spacing and the growth rule are numbers (FR-003, FR-004); a shared first run ends at the first bend (FR-003); SC-002 says 60 and includes the issue's model; `edgePath` and `edgeSvg` stay as they are for the other diagrams (FR-012); the tests that change on purpose are named (FR-013); the `decides` return arrow keeps its shape, takes a track in its gap, and its label sits beside its vertical run as a stated exception (FR-002, FR-003).

### Plan review 2026-12-15

- D1: A bracket's label keeps its place above the bracket's top edge but slides right, like an arrow label, past any vertical run through its band, on a label row of its own, so a trigger label beside that run sits on another row (FR-014).
- D2: A bracket's outline encloses its members and every run of an arrow whose two ends both lie inside it, so its pad grows past such a run's track (FR-014).
- D3: For the bracket rule, a box whose centre lies inside a bracket counts as inside, member or not (FR-001).
- D4: The notes under a command with its own events move 20 px right, clear of its `tree` line (FR-011).
- D5: An actor's arrow into its own command runs 24 px in from the column's left edge (FR-003).
- The owner authorized the build once tasks and analysis are clean, starting with a spike that checks the bracket rule on every named model.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On the board, every arrow's drawn path MUST, for every model, under every rule set, with `showUnused` true and false:
  - stay outside every box except its two ends, a box being its outline (not a command's shadow) shrunk by 2 px, so a curve or corner grazing it counts the same way every time;
  - stay outside every note line under a box;
  - stay outside every boundary bracket's label;
  - cross a boundary bracket's outline only when exactly one of its two ends lies inside the bracket, and then once; an end lies inside when its box's centre does, member or not.
- **FR-002**: Every arrow label MUST meet no arrow path (its own included), no box, no note line, no bracket outline, no bracket label and no other arrow label. This covers every label an arrow carries: an actor's trigger label, a guard (`-[userId != ownerId]->`, `always`), a `reads` label (`fresh 24h`, `may be empty`, and a guard on a processor's read), a `decides` label (`*`, `#tag`, `window ...`, `as alias`, `not in append`) and an `invokes` or `emits` argument or guard label (`orderId`). Placement:
  - An arrow with a channel run (FR-003) carries its label above that run: the baseline 6 px above the run's line, so the label's box ends at least 2.5 px above it. The label starts 6 px right of the run's left end and slides right along the run, in 4 px steps, to the first place where it meets nothing; when no place on the run is free, the first column the run passes over (or the gap, when the run passes over no column) grows to fit it (FR-004).
  - A straight arrow between neighbours in one row carries its label above it in the gap, with the same 6 px baseline; the gap grows to fit it.
  - An arrow with no horizontal run, an actor's trigger into its own command and a `decides` return arrow, carries its label beside its vertical run, starting 4 px right of it, in the channel the run crosses, on a label row of its own in that channel.
  - A label's box is its text width by its font size, plus 1.5 px all round for the 3 px halo. Text width for sans text is 0.7 em for each capital or digit and 0.6 em for any other character (at 10 px: 7 px and 6 px); monospace uses `renderBoard`'s own 7.3 px at 12 px (bracket labels at 10.5 px: 6.39 px). Measured in Chromium with canvas `measureText`, `system-ui` (DejaVu Sans on the test machine) averages 0.67 em for capitals, 0.64 em for digits and 0.56 em for lower case, and Arial (Liberation Sans) less, so `rejects AMOUNT_INVALID` measures 126 px against a box of 145 px.
- **FR-003**: Crossings MUST be removed by routing, not placement; box columns and rows from `buildBoard` are unchanged. Arrows run in gaps (between columns, vertical runs) and channels (between rows and lanes, horizontal runs), never across a box. Routes by where the target sits:
  - Later column: the arrow leaves the source's right side, runs on its own track in the gap right of the source's column, turns into a track in a channel, runs to the gap left of the target's column, turns onto a track there and enters the target's left side. The channel is the one beside the target's row on the source's side (above the target when the source is higher, below it when lower, below the row when both share it). When that channel would break FR-001, the nearest other channel that keeps FR-001 is used. An unlabelled arrow into the next column in another row skips the channel run: right side, one track in the shared gap, left side.
  - Same row, next column, no box between: a straight line from the source's right side to the target's left side.
  - Same column, another row: when no box sits between them in that column, a straight vertical line 24 px in from the column's left edge, from the source's bottom (target below) or top (target above) to the target's top or bottom; otherwise the `decides` return shape below.
  - `tree`: unchanged, down from the command's bottom 12 px in from its left and into the event's left side.
  - `decides` return (same column, event below): unchanged shape, out of the event's right side, up and into the command's right side; its vertical run takes a track in the gap right of the column like any other.
  Tracks: 8 px apart in a gap or a channel, and 12 px from the gap's or channel's edge (a box column, a note, a bracket outline or label); a channel track that carries a label has 18 px above it, for the label. Entry and exit points: every arrow leaving or entering one side gets its own point, spread 8 px apart around the side's middle; arrows leaving one box side may instead share their stub from the side into the gap, and part at the first bend. Arrows may cross other arrows; they never run along one another except that shared stub.
- **FR-004**: The board grows only as its tracks and labels need:
  - a gap's width is the larger of today's 48 px and 24 px plus 8 px per track after the first, plus the pads of the brackets whose outlines fall in it, and wide enough for a label FR-002 puts in it;
  - a channel's height is the larger of today's space and its note lines, its tracks and label rows (FR-003), with 12 px at each edge;
  - a column widens only for a label FR-002 cannot otherwise place.
  A board with nothing to avoid keeps today's size.
- **FR-005**: A new pure function `boardGeometry(board)` in `lib/diagram/geometry.js` MUST return everything `renderBoard` draws, in pixels: each box's outline, each note line's box, each bracket's outline and label box, each arrow's path as points and as an SVG path, and each arrow label's position and box. `renderBoard` MUST draw from it. A test MUST build the issue's model, every file in `examples/` and every guarantee model in `test/guarantee.test.js`, under all four rule sets, with `showUnused` true and false, call `boardGeometry`, and fail naming the model, rule set, arrow and the box, note, bracket or label when FR-001 or FR-002 is broken.
- **FR-006**: `check()`, the parse output, `buildBoard`'s nodes and edges, the Mermaid and DOT exports and the `<desc>` counts MUST be unchanged; only the drawn SVG changes.
- **FR-007**: The guarantee goldens hold the `core` board's placement, which routing does not change, so they MUST NOT change.
- **FR-008**: `renderBoard` and `boardEdge` are P0 and `renderBoard` is already over its CC budget (21). The change MUST record `node scripts/bench.js` before and after in the PR, keep the board inside the P0 budget, and put routing and label placement in their own functions with Performance & Risk Budget blocks rather than growing `renderBoard`.
- **FR-009**: `node scripts/build-site.js` MUST be rerun; the site's board image is `twitter-pure.dsl`, which has 11 to 12 crossings today, so it changes.
- **FR-010**: `docs/ARCHITECTURE.md`'s board section MUST say how arrows avoid boxes, notes and brackets and where labels sit, one sentence per line, no em dashes. The `docs-steward` refresh is deferred to #97.
- **FR-011**: A box with a `tree` line under it (a command with its own events) MUST draw its notes starting 20 px in from its left edge, clear of the line; the column widens by those 20 px only when a note sets its width.
- **FR-012**: `edgePath` and `edgeSvg` MUST stay unchanged, because `renderGraph` uses them for the containers, data flow, context and deployment diagrams, which keep their curves and midpoint labels.
- **FR-014**: Boundary brackets:
  - a bracket's outline MUST enclose its members' boxes and every run of an arrow whose two ends both lie inside it, with today's pad (9 + 5 px per earlier bracket) as the minimum, plus 8 px past such a run's track;
  - a bracket's label MUST sit 5 px above the outline's top edge, starting 8 px in, and slide right in 4 px steps past any vertical run, note, box or other label in its band, on a label row of its own in that channel.
- **FR-013**: Tests that change on purpose, in `test/diagram.test.js`: "decides svg: dotted, routed by column, with a legend entry only when present" asserts a curve (`d="M... C`) for `item-added` to `closeCart`, which becomes a routed path of straight runs; its return-arrow assertion for `item-added` to `addItem` (`M H V H`) stays. Any other assertion on a board path's shape found while building is named in the PR.

### Out of scope

- Arrows crossing other arrows.
- Backward arrows: #106 (`specs/017-board-repeats`) already replaced them with repeats, and its Out of scope hands forward crossings to this issue.
- The containers, data flow, context and deployment diagrams (`renderGraph`).
- Any change to the language, the parser or the validation rules.

### Key Entities

- **Board node and edge**: unchanged from `lib/diagram/board.js`.
- **Drawn geometry**: `boardGeometry(board)` in `lib/diagram/geometry.js` (FR-005): boxes, note lines, brackets with their labels, arrow paths and arrow labels, in pixels, as `renderBoard` draws them.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the issue's model under every rule set, 0 arrows cross a box (today 1 under `core`, 2 under the others) and the guard label meets nothing (today it sits on its own arrow).
- **SC-002**: For the issue's model, every example and every guarantee model under every rule set, 0 arrows cross a box (today 52 under `core` and 60 under each other rule set, 232 in all), 0 arrows run through another box's note (today 5) or their own end's note (today 96, almost all `tree` lines), 0 arrows cross a bracket outline more than FR-001 allows (today 16) and 0 arrows run through a bracket label (today 37).
- **SC-003**: For the same boards, 0 arrow labels meet an arrow, a box, a note, another arrow label, a bracket outline or a bracket label (today 73 of 84 labels meet an arrow or a box, 1 meets a note or another label, and 7 meet a bracket or its label).
- **SC-004**: A test fails on a deliberate regression of either kind.
- **SC-005**: Parse + check + board for the 30 kB bench model stays under 50 ms.

### Measurement on main

Measured on `origin/main` at `a7d17be` (1.14.0, after #103, #104, #85 and #106) with `node specs/020-board-crossings/probe.js`.
The probe draws each board with `render(model, 'eventmodel', 'svg', 'light', { profile })` and reads the SVG back:

- A box is the last `<rect>` of its `.nd` group, the outline rather than a command's shadow.
- An arrow is its `.ed` group's path, with each curve sampled at 24 points; it crosses a box when a segment enters the box shrunk by 2 px.
- A text's box follows FR-002: 0.6 em a character for sans, 7.3 px at 12 px for monospace, plus 1.5 px all round for the halo; it overlaps when it meets an arrow segment or another rectangle.
- A note line is a 9.5 px text right after its box's `.nd` group; a bracket is the first `<rect>` and `<text>` of a `.gp` group.
- An arrow crosses a bracket more than needed when its sampled path crosses the outline more times than one (exactly one end's centre inside) or zero (otherwise).

The issue's model is the policies block from `docs/LANGUAGE.md`; the guarantee models are those in `test/guarantee.test.js`.

| Model | Rule set | Size (px) | Arrows | Arrows crossing a box | Arrow labels | Labels on their own arrow only | Labels on another arrow or a box |
|---|---|---|---|---|---|---|---|
| issue-102 | core | 1708 x 432 | 7 | 1 | 1 | 1 | 0 |
| issue-102 | workshop | 2040 x 432 | 8 | 2 | 1 | 1 | 0 |
| issue-102 | eventmodeling | 2040 x 432 | 8 | 2 | 1 | 1 | 0 |
| issue-102 | slicerm | 2040 x 432 | 8 | 2 | 1 | 1 | 0 |
| example-billing | core | 2019 x 432 | 13 | 6 | 4 | 3 | 0 |
| example-billing | workshop | 2198 x 432 | 14 | 8 | 4 | 3 | 0 |
| example-billing | eventmodeling | 2198 x 432 | 14 | 8 | 4 | 3 | 0 |
| example-billing | slicerm | 2198 x 432 | 14 | 8 | 4 | 3 | 0 |
| example-payment-webhook | core | 1494 x 588 | 8 | 3 | 2 | 0 | 1 |
| example-payment-webhook | workshop | 1410 x 588 | 9 | 3 | 2 | 0 | 2 |
| example-payment-webhook | eventmodeling | 1410 x 588 | 9 | 3 | 2 | 0 | 2 |
| example-payment-webhook | slicerm | 1410 x 588 | 9 | 3 | 2 | 0 | 2 |
| example-rate-limiter | core | 2352 x 588 | 16 | 4 | 5 | 2 | 3 |
| example-rate-limiter | workshop | 2885 x 588 | 18 | 5 | 5 | 1 | 3 |
| example-rate-limiter | eventmodeling | 2885 x 588 | 18 | 5 | 5 | 1 | 3 |
| example-rate-limiter | slicerm | 2885 x 588 | 18 | 5 | 5 | 1 | 3 |
| example-twitter-pure | core | 2747 x 510 | 24 | 11 | 2 | 1 | 1 |
| example-twitter-pure | workshop | 3097 x 510 | 26 | 12 | 2 | 1 | 1 |
| example-twitter-pure | eventmodeling | 3097 x 510 | 26 | 12 | 2 | 1 | 1 |
| example-twitter-pure | slicerm | 3097 x 510 | 26 | 12 | 2 | 1 | 1 |
| forms | core | 4031 x 432 | 31 | 27 | 6 | 3 | 3 |
| forms | workshop | 4556 x 432 | 34 | 29 | 6 | 4 | 1 |
| forms | eventmodeling | 4556 x 432 | 34 | 29 | 6 | 4 | 1 |
| forms | slicerm | 4556 x 432 | 34 | 29 | 6 | 4 | 1 |
| unscoped | core | 1244 x 432 | 5 | 0 | 1 | 1 | 0 |
| unscoped | workshop | 1207 x 432 | 6 | 1 | 1 | 1 | 0 |
| unscoped | eventmodeling | 1207 x 432 | 6 | 1 | 1 | 1 | 0 |
| unscoped | slicerm | 1207 x 432 | 6 | 1 | 1 | 1 | 0 |
| undrawable | core | 1041 x 432 | 2 | 0 | 0 | 0 | 0 |
| undrawable | workshop | 1041 x 432 | 2 | 0 | 0 | 0 | 0 |
| undrawable | eventmodeling | 1041 x 432 | 2 | 0 | 0 | 0 | 0 |
| undrawable | slicerm | 1041 x 432 | 2 | 0 | 0 | 0 | 0 |
| stray | core | 1041 x 432 | 3 | 0 | 0 | 0 | 0 |
| stray | workshop | 1041 x 432 | 3 | 0 | 0 | 0 | 0 |
| stray | eventmodeling | 1041 x 432 | 3 | 0 | 0 | 0 | 0 |
| stray | slicerm | 1041 x 432 | 3 | 0 | 0 | 0 | 0 |

| Model | Rule set | Arrows through another box's note | Arrows through a note of their own end | Arrows crossing a bracket more than needed | Arrows through a bracket label | Labels meeting a note or another label | Labels meeting a bracket or its label |
|---|---|---|---|---|---|---|---|
| issue-102 | core | 0 | 0 | 0 | 0 | 0 | 0 |
| issue-102 | workshop | 0 | 0 | 0 | 0 | 0 | 0 |
| issue-102 | eventmodeling | 0 | 0 | 0 | 0 | 0 | 0 |
| issue-102 | slicerm | 0 | 0 | 0 | 0 | 0 | 0 |
| example-billing | core | 0 | 2 | 0 | 2 | 0 | 0 |
| example-billing | workshop | 0 | 2 | 0 | 1 | 0 | 0 |
| example-billing | eventmodeling | 0 | 2 | 0 | 1 | 0 | 0 |
| example-billing | slicerm | 0 | 2 | 0 | 1 | 0 | 0 |
| example-payment-webhook | core | 0 | 3 | 1 | 1 | 0 | 0 |
| example-payment-webhook | workshop | 0 | 3 | 1 | 1 | 0 | 0 |
| example-payment-webhook | eventmodeling | 0 | 3 | 1 | 1 | 0 | 0 |
| example-payment-webhook | slicerm | 0 | 3 | 1 | 1 | 0 | 0 |
| example-rate-limiter | core | 0 | 2 | 1 | 2 | 0 | 2 |
| example-rate-limiter | workshop | 0 | 2 | 1 | 1 | 0 | 1 |
| example-rate-limiter | eventmodeling | 0 | 2 | 1 | 1 | 0 | 1 |
| example-rate-limiter | slicerm | 0 | 2 | 1 | 1 | 0 | 1 |
| example-twitter-pure | core | 1 | 16 | 2 | 5 | 1 | 1 |
| example-twitter-pure | workshop | 0 | 16 | 2 | 3 | 0 | 0 |
| example-twitter-pure | eventmodeling | 0 | 16 | 2 | 3 | 0 | 0 |
| example-twitter-pure | slicerm | 0 | 16 | 2 | 3 | 0 | 0 |
| forms | core | 1 | 1 | 0 | 2 | 0 | 1 |
| forms | workshop | 1 | 1 | 0 | 1 | 0 | 0 |
| forms | eventmodeling | 1 | 1 | 0 | 1 | 0 | 0 |
| forms | slicerm | 1 | 1 | 0 | 1 | 0 | 0 |
| unscoped | core | 0 | 0 | 0 | 0 | 0 | 0 |
| unscoped | workshop | 0 | 0 | 0 | 0 | 0 | 0 |
| unscoped | eventmodeling | 0 | 0 | 0 | 0 | 0 | 0 |
| unscoped | slicerm | 0 | 0 | 0 | 0 | 0 | 0 |
| undrawable | core | 0 | 0 | 0 | 0 | 0 | 0 |
| undrawable | workshop | 0 | 0 | 0 | 0 | 0 | 0 |
| undrawable | eventmodeling | 0 | 0 | 0 | 0 | 0 | 0 |
| undrawable | slicerm | 0 | 0 | 0 | 0 | 0 | 0 |
| stray | core | 0 | 0 | 0 | 1 | 0 | 0 |
| stray | workshop | 0 | 0 | 0 | 1 | 0 | 0 |
| stray | eventmodeling | 0 | 0 | 0 | 1 | 0 | 0 |
| stray | slicerm | 0 | 0 | 0 | 1 | 0 | 0 |

With showUnused false: 161 arrows crossing a box, 70 labels overlapping, over all models and rule sets.

`eventmodeling` and `slicerm` give the same numbers as `workshop` on every model, because all three draw implied read models.

All three symptoms in the issue still show on main:

- Under `workshop`, `eventmodeling` and `slicerm`, `evt:tweet-liked -> implied:tweet-liked` crosses `cmd:shipOrder`, because `shipOrder` takes column 2, between `tweet-liked` (column 1) and its implied read model (column 3).
- Under every rule set, `policy:NotifyLiker -> cmd:recordLike` crosses `cmd:sendLikeNotification`, which sits in the column between them in the same row.
- Under every rule set, the label `userId != ownerId` sits on its own arrow.

Crossings by kind under `core` (52), as arrow source -> target, through the box crossed:

| Arrow | Through | Count | How it is drawn today |
|---|---|---|---|
| read model -> processor (`reads`) | processor, actor, timer, repeat | 22 | elbow up from the read model, then along the processor's row through every box between |
| event -> read model, command or processor (`projects`, `decides`, `triggers`) | command, read model, event, repeat | 27 | forward curve from the event lane up across the lanes between |
| processor -> command or event (`invokes`, `emits`) | command, read model | 3 | forward curve, through a box in the column between |

Under `workshop` (60) the same three classes appear; most of the extra crossings are `projects` arrows passing through implied read models, which sit in the command lane.

What each approach can clear:

- Routing alone, with arrows running only in the gaps between columns and between lanes, clears every class, because boxes never sit in those gaps.
- Placement alone cannot clear the forward curves: an event in column c that feeds a box in column c + 3 must cross the lanes between, where boxes of columns c + 1 and c + 2 sit, unless its line runs in a gap.
  Placement can clear the issue's two arrows (keep a slice's boxes in adjacent columns, stack a named policy's results in one column) and lower the counts.

Arrow labels (84 across the four rule sets, 73 of them overlapping): 44 sit only on their own arrow, because `edgeSvg` centres a label 4 px above the midpoint of a curve, which cuts through it when the curve is diagonal; 29 meet another arrow or a box.
Among the 29, the `reads` labels (`fresh 24h`, `fresh 5s`) sit on their own source box, and the guard labels into processors under `workshop` (`violationsLastHour > 50`, `count(tweet-created*(ha…`, `scoreBy("payment-fraud-…`) sit on the processor.

## Assumptions

- The issue was filed against 1.10.0; #106 removed every backward arrow, so every crossing left is on a forward arrow.
- The board's column and row placement is sound for time order; the issue is about how arrows and labels are drawn between boxes.
- The probe's label width is an estimate; the test will use the width `renderBoard` computes, which is the same monospace advance for boxes and an estimate for sans labels.
