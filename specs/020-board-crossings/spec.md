# Feature Specification: Board arrows touch only their two ends, and arrow labels sit clear of arrows and boxes

**Feature Directory**: `specs/020-board-crossings`

**Created**: 2026-12-14

**Status**: Clarified

**Input**: User description: "Issue #102 (https://github.com/bytesbybrandon/eventline/issues/102): on the event model board, arrows are drawn through boxes that are not their ends, and a guard label sits on top of an arrow. Reproduce with the policies example from docs/LANGUAGE.md (`NotifyLiker`, `ShipOrders`, `NightlyReport`). An arrow should only touch the two boxes it joins, and a label should not sit on a line. Either route arrows around boxes in their way, or place boxes so no arrow has to pass through one. Accept when: no arrow on the board crosses a box other than its two ends, for this model and every shipped example; guard labels do not overlap arrows or boxes; a test fails if a future change brings either back."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Follow an arrow from its source to its target without it passing through another box (Priority: P1)

A modeler draws the board for the issue's policies model.
Today, under `workshop`, the arrow from `tweet-liked` up to its implied read model runs under `shipOrder()` and leaves by its right side, so it reads as `shipOrder() -> tweet-liked`.
Under every rule set the `[default]` arrow from `NotifyLiker` to `recordLike()` runs behind `sendLikeNotification()`, so `recordLike()` looks reached from `sendLikeNotification()`.
After this change each arrow touches only the two boxes it joins.

**Why this priority**: an arrow through a third box states a link the model does not state, which breaks the One rule in `docs/ARCHITECTURE.md`.

**Independent Test**: Draw the board for the issue's model, every example and every guarantee model under every rule set, and check that no arrow's drawn path enters a box other than its two ends.

**Acceptance Scenarios**:

1. **Given** the issue's model under `workshop`, `eventmodeling` or `slicerm`, **When** the board is drawn, **Then** the arrow from `tweet-liked` to its implied read model does not enter `shipOrder()`.
2. **Given** the issue's model under any rule set, **When** the board is drawn, **Then** the `[default]` arrow from `NotifyLiker` to `recordLike()` does not enter `sendLikeNotification()`.
3. **Given** any example or guarantee model under any rule set, **When** the board is drawn, **Then** no arrow enters a box other than its two ends.

---

### User Story 2 - Read an arrow's label without a line running through it (Priority: P1)

A modeler reads the guard `userId != ownerId` on the arrow from `NotifyLiker` to `sendLikeNotification()`.
Today the label sits at the middle of a diagonal curve, so the curve runs through the text.
After this change the label sits clear of every arrow, its own included, and of every box.

**Why this priority**: a guard is how the board shows which branch a policy takes; text with a line through it is hard to read.

**Independent Test**: Draw the same boards and check that no arrow label's text box meets an arrow's path or a box.

**Acceptance Scenarios**:

1. **Given** the issue's model, **When** the board is drawn, **Then** the label `userId != ownerId` meets no arrow and no box.
2. **Given** any example or guarantee model under any rule set, **When** the board is drawn, **Then** no arrow label (guard, trigger, decides or read label) meets an arrow, a box or another arrow label.
3. **Given** an arrow with a label, **When** the board is drawn, **Then** the label sits just above a horizontal run of that arrow.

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
- Several arrows may need the same gap between columns or lanes: each gets its own track, and the gap widens when its tracks do not fit (FR-003, FR-004).
- Arrows leaving one box, such as a named policy's results or an event feeding a read model and a command, may share their first run before they part (FR-003).
- An arrow between neighbouring boxes in one row, with nothing between them, may stay a short straight line; it still gets a horizontal run for its label.
- Notes under boxes (`checks ...`, `from ...`, `read in ...`) and boundary bracket labels are text too; they are not covered by this change or its test (Out of scope).
- Arrows crossing other arrows are not in the issue and stay allowed.

## Clarifications

### Session 2026-12-14

- Q: How are crossings removed: route arrows around boxes, place boxes so no arrow needs to pass through one, or a mix? → A: Route arrows in the gaps. Lines run up and down in the gaps between columns and across in the gaps between lanes and rows, and enter their target from the side. Box placement is unchanged, so the board's columns, rows and the guarantee goldens stay as they are.
- Q: Which arrow labels does the rule cover, and where do they go? → A: Every arrow label, not only guards: guard, trigger, decides and read labels. Each sits just above its arrow's horizontal run, clear of every arrow, its own included, every box and every other arrow label.
- Q: May the board grow wider or taller? → A: Yes, both, only as much as the routes and labels need. Today's gaps (48 px between columns, 28 px between rows in a lane) are the minimum, so a board with nothing to avoid keeps today's size.
- Q: What does the regression test cover? → A: The issue's model, every example and every guarantee model, under all four rule sets, with `showUnused` on and off. It checks that no arrow enters a box other than its ends, with a 2 px tolerance for corner grazes, and that no arrow label meets an arrow, a box or another label. It reads the geometry from a function `renderBoard` itself uses, not by parsing the SVG.
- Q: May two arrows share a stretch of line? → A: No. Each arrow gets its own track a few px apart, except that arrows leaving the same box may share their first run, as a fan-out.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On the board, every arrow's drawn path MUST stay outside every box except its two ends, for every model, under every rule set, with `showUnused` true and false. A box is its outline from `renderBoard`, shrunk by 2 px so a curve grazing a corner counts the same way every time.
- **FR-002**: Every arrow label (guard, trigger, decides and read labels) MUST sit just above a horizontal run of its own arrow and MUST meet no arrow path, its own included, no box and no other arrow label. A label's text box is its computed text width by its font height.
- **FR-003**: Crossings MUST be removed by routing, not placement. Every arrow runs only in the gaps between columns (vertical runs) and between lanes or rows (horizontal runs), leaves its source and enters its target from a side, and keeps its arrowhead at its target. Each arrow has its own track in a gap, a few px from the next; arrows leaving the same box may share their first run. Box columns and rows from `buildBoard` are unchanged. The `tree` line and the `decides` return arrow keep their shape.
- **FR-004**: A gap between columns, lanes or rows MAY grow wider or taller, only as much as its tracks and labels need. Today's gaps are the minimum, so a board with nothing to avoid keeps today's size.
- **FR-005**: A test MUST build and draw the issue's model, every file in `examples/` and every guarantee model in `test/guarantee.test.js`, under all four rule sets, with `showUnused` true and false, and fail with the model, rule set, arrow and box or label when FR-001 or FR-002 is broken. It reads the geometry (box outlines, arrow paths, label boxes) from a function that `renderBoard` itself uses to draw, so it checks what a reader sees without parsing the SVG.
- **FR-006**: `check()`, the parse output, `buildBoard`'s nodes and edges, the Mermaid and DOT exports and the `<desc>` counts MUST be unchanged; only the drawn SVG changes.
- **FR-007**: The guarantee goldens hold the `core` board's placement, which routing does not change, so they MUST NOT change.
- **FR-008**: `renderBoard` and `boardEdge` are P0 and `renderBoard` is already over its CC budget (21). The change MUST record `node scripts/bench.js` before and after in the PR, keep the board inside the P0 budget, and put any new routing or label placement in its own function with a Performance & Risk Budget block rather than growing `renderBoard`.
- **FR-009**: `node scripts/build-site.js` MUST be rerun; the site's board image is `twitter-pure.dsl`, which has 11 to 12 crossings today, so it changes.
- **FR-010**: `docs/ARCHITECTURE.md`'s board section MUST say how arrows avoid boxes and where labels sit, one sentence per line, no em dashes, and the `docs-steward` skill MUST be run in maintain mode after.

### Out of scope

- Arrows crossing other arrows.
- Arrows passing through the notes under boxes or through boundary bracket labels.
- Backward arrows: #106 (`specs/017-board-repeats`) already replaced them with repeats, and its Out of scope hands forward crossings to this issue.
- The containers, data flow, context and deployment diagrams (`renderGraph`).
- Any change to the language, the parser or the validation rules.

### Key Entities

- **Board node and edge**: unchanged from `lib/diagram/board.js`.
- **Drawn geometry**: each box's outline, each arrow's path and each label's text box, as `renderBoard` draws them, returned by a function `renderBoard` uses so FR-005's test can read them.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the issue's model under every rule set, 0 arrows cross a box (today 1 under `core`, 2 under the others) and the guard label meets nothing (today it sits on its own arrow).
- **SC-002**: For every example and guarantee model under every rule set, 0 arrows cross a box (today 52 under `core` and 61 under each other rule set, 232 in all).
- **SC-003**: For the same boards, 0 arrow labels meet an arrow or a box (today 73 of 84 arrow labels across the four rule sets).
- **SC-004**: A test fails on a deliberate regression of either kind.
- **SC-005**: Parse + check + board for the 30 kB bench model stays under 50 ms.

### Measurement on main

Measured on `origin/main` at `a7d17be` (1.14.0, after #103, #104, #85 and #106) with `node specs/020-board-crossings/probe.js`.
The probe draws each board with `render(model, 'eventmodel', 'svg', 'light', { profile })` and reads the SVG back:

- A box is the last `<rect>` of its `.nd` group, the outline rather than a command's shadow.
- An arrow is its `.ed` group's path, with each curve sampled at 24 points; it crosses a box when a segment enters the box shrunk by 2 px.
- A label's text box is 5.6 px per character by 10 px, an estimate for 10 px sans; it overlaps when it meets an arrow segment or a box rectangle.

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

Under `workshop` (61) the same three classes appear; most of the extra crossings are `projects` arrows passing through implied read models, which sit in the command lane.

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
