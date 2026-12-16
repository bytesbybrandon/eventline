# Feature Specification: Repeat a shared element on the board instead of drawing arrows backward in time

**Feature Directory**: `specs/017-board-repeats`

**Created**: 2026-12-14

**Status**: Approved

**Input**: User description: "Issue #106 (https://github.com/bytesbybrandon/eventline/issues/106): the event model board reads left to right as a timeline. When a box later in the board feeds something earlier, the arrow has to run backward, which reads as time going backward and crosses other boxes (#102). Backward arrows come from `from [...]` reads of a read model drawn to the right, `on [...]` reads of an event recorded later (#103 draws these as a loop back), and policies started by a later event. Classic Event Modeling avoids this by repeating an element where it is used. When an arrow's source sits at or right of its target, draw a repeat of the source box just left of the target instead of a backward arrow. A repeat is marked as one and linked to its original: the same link target in SVG, and the playground lights every copy together when any is pointed at. Repeats never count as new elements: counts, outputs and checks are unchanged. Decide in the spec which arrows get repeats and which may still go backward, the repeat's look and legend entry, whether a repeat sits in the same lane as the original, how Mermaid and DOT show repeats, and how this replaces the loop-back route #103 adds for events to the right."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read the board left to right without arrows running back in time (Priority: P1)

A modeler opens the board for `examples/rate-limiter.dsl`.
`makeRequest` reads `TierLimit` with `from [...]`, but `TierLimit` is drawn three columns to its right, so today a dashed arrow loops back across the board.
After this change a repeat of `TierLimit` sits just left of `makeRequest`, marked as a repeat, and its arrow runs forward into the command.

**Why this priority**: the board is a timeline, and an arrow running right to left reads as time running backward and crosses other boxes (#102).

**Independent Test**: Build the board for every example under every rule set and check that no arrow runs from a later column to an earlier one.

**Acceptance Scenarios**:

1. **Given** a command that reads with `from [...]` a read model drawn to its right, **When** the board is drawn, **Then** a repeat of the read model sits left of it and the `reads` arrow runs from the repeat.
2. **Given** a command that decides with `on [...]` from an event drawn to its right, **When** the board is drawn, **Then** a repeat of the event sits left of the command and the dotted "decides from" arrow runs from the repeat, in place of #103's loop back.
3. **Given** a processor that calls a command or records an event already drawn to its left, **When** the board is drawn, **Then** a repeat of that command or event sits just right of the processor and the arrow runs into the repeat.
4. **Given** a worker box shared by two policies whose second trigger is drawn right of it, **When** the board is drawn, **Then** a repeat of the worker sits just right of the trigger (or of its implied read model under `workshop`, `eventmodeling` and `slicerm`) and the arrow runs into the repeat.
5. **Given** two commands that record the same event, **When** the board is drawn, **Then** the event hangs under the first, a repeat of it hangs under the second in the second's own column, and the second's `emits` arrow runs straight down into the repeat.
6. **Given** a command that reads an event it records itself, **When** the board is drawn, **Then** #103's short return arrow in the same column stays.

---

### User Story 2 - Know a repeat is the same element (Priority: P1)

A modeler sees two `TierLimit` boxes on one board.
The second keeps the read model's look, with the sub-label `repeat` and a small `↻` mark in its corner, links where the original links, and pointing at either lights both, so the modeler never mistakes it for a second read model.

**Why this priority**: a repeat that looked like a new element would break the rule that a diagram draws only what the model states.

**Independent Test**: Render the board as SVG with links, and load it in the playground; check the repeat's look, its link target, and that pointing at either copy lights both.

**Acceptance Scenarios**:

1. **Given** a board with a repeat, **When** it renders as SVG, **Then** the repeat keeps its original's normal look, its sub-label starts with `repeat`, a small `↻` mark sits in its corner, and the legend has the entry "↻ = repeat of an element drawn elsewhere".
2. **Given** a board with no repeat, **When** it renders as SVG, **Then** the legend has no `↻` entry.
3. **Given** a board rendered with links, **When** a repeat box is clicked, **Then** it follows the same link target as its original, and links into the board still land on the original.
4. **Given** the playground, **When** any copy of an element is pointed at or selected, **Then** every copy lights, the lineage of every copy lights, the readout says the element is a repeat when a repeat is pointed at, and selecting a repeat selects the original's lines in the editor.

---

### User Story 3 - Counts, outputs and checks stay the same (Priority: P2)

A modeler or a script reads the board's description, the exports and the check results.
None of them change because of repeats.

**Why this priority**: the ticket says repeats never count as new elements.

**Independent Test**: Compare the `<desc>` counts, `check()` findings and the Mermaid and DOT exports of each example before and after the change.

**Acceptance Scenarios**:

1. **Given** any model, **When** the board renders as SVG, **Then** the `<desc>` counts of commands, events, read models, processors and links are the same as before this change.
2. **Given** any model, **When** `check()` runs, **Then** its findings are the same as before.
3. **Given** any model, **When** it exports as Mermaid or DOT, **Then** the output is the same as before: one node per element and the arrows as they were.

---

### Edge Cases

- A read model nobody declares (`not declared`), an assumed or declared event, an implied read model or a command that is `not modeled` is repeated: the repeat keeps the original's dashed outline and its sub-label reads `repeat · <original sub-label>`, for example `repeat · assumed` (FR-002).
- A hung event's branch label (`always`, `if <guard>`) and a box's slice name (`state change`, `state view`, `translation`) are not copied: those repeats read just `repeat`.
- A command reads an event it records itself, such as `request-logged*` under `makeRequest` or `payment-captured*` under `ingestCharge` in `examples/payment-webhook.dsl`: the same-column return arrow stays (FR-008).
- Two commands to the left of `TierLimit` both read it: each gets its own repeat (FR-003).
- One target reads two originals drawn to its right: both repeats share the one column inserted before the target, in their own lanes, stacked as rows when they share a lane (FR-003).
- Two commands record the same event: the second command's `emits` arrow runs back to the first command's column today (the `cmdEmitsEarlierEvent` probe); the event is repeated under the second command (FR-003).
- A policy's trigger event that nothing records sits at the right end of the board and may feed a read model drawn left of it with a backward `projects` arrow: the event is repeated just left of the read model.
- With `showUnused: false`, a repeat whose only arrow ran into a dropped read model is dropped with it (FR-011).
- A processor invokes a declared command placed earlier, such as `billing -> charge(cartId)` started by an event recorded after `charge` is drawn: `charge` is repeated right of the processor (FR-001).
- A policy rule records an event already drawn earlier, such as the unnamed automation in `examples/rate-limiter.dsl` that records `request-logged`: `request-logged` is repeated right of the automation (FR-001).
- One worker serves two policies and the second trigger sits right of the worker's box: the worker is repeated right of that trigger, and only the backward arrow moves to the repeat; the rule's results keep their arrows from the original box, which run forward.
- Commands in a loop, where `orderCommands` drops the edge that closes the loop, still have an `on [...]` read of an event to their right; that read gets a repeat like any other.
- `showUnused: false` drops unused read models; nothing reads an unused read model, so no repeat of one exists to drop.
- `tree` arrows and actor `triggers` arrows always run within one column, so they never get a repeat.
- A repeat carries no notes (`checks`, `from`, `read in`, `rejects`, `translates from`): the notes stay on the original.

## Clarifications

### Session 2026-12-14

- Q: Which arrows into a box get a repeat of their source? → A: Every arrow that runs backward from a read model or an event: `reads` into a command or processor, and `decides`. The source is repeated just left of the target. An arrow into a processor runs backward only when its worker box is shared by a later trigger, and the next answer repeats the worker in that case.
- Q: What happens to backward arrows whose shared element is the target (a processor's `invokes` or `emits` into an earlier box, or a worker shared by a later trigger)? → A: Repeat the shared end, the target, just right of the source, so every arrow runs forward.
- Q: Does #103's same-column return arrow stay? → A: Yes; it is short, crosses nothing, and the command reads earlier occurrences of its own event.
- Q: How does a repeat look, and what does the legend say? → A: The original's shape and style with a second outline offset behind it like a stacked card, and the sub-label `repeat` (for example `repeat · assumed`); the legend adds "stacked box = repeat of an element drawn elsewhere" only when the board has a repeat.
- Q: Which lane and column does a repeat sit in? → A: The original's lane, in a new column inserted just left of the target (input side) or just right of the source (target side), with the grid's existing column insert.
- Q: Does one repeat serve several targets? → A: No; one repeat per original per box it connects to.
- Q: How do Mermaid and DOT show repeats? → A: They keep one node per element and the arrows as they are; they lay themselves out with no time axis, so the exports do not change.
- Q: What happens to the back-loop route in `renderBoard`? → A: Nothing reaches it once repeats cover every backward arrow, so it is deleted, and a test checks that no arrow on any example under any rule set runs backward.
- Q: How does the playground treat a repeat? → A: All copies act as one element: pointing at any copy lights every copy and the lineage of every copy, the readout says "TierLimit is a read model (repeat).", selecting a repeat selects the original's lines, and moving the caret onto the element lights every copy and scrolls to the original.
- Q: Is a repeat inside its original's boundary bracket and slice, and how does the One rule describe it? → A: Repeats sit outside boundary brackets and slices; `docs/ARCHITECTURE.md` gets a One rule bullet saying a repeat is the same element drawn again and is not a new element.

### Spec review 2026-12-14

- Look, replacing the stacked card: a repeat keeps its original's normal look (a command keeps its existing offset outline), adds the sub-label `repeat` and a small `↻` mark in its corner; the legend entry is "↻ = repeat of an element drawn elsewhere", shown only when the board has a repeat. A hung event's branch label is not copied; the sub-label is `repeat`, plus the original's sub-label only when that marks the box as dashed (FR-002).
- When two commands record the same event, the second command gets a repeat of the event under it, in its own column, so its `emits` arrow runs straight down; this follows "repeat the shared end".
- Reviewer fixes folded in: every edge kind is covered (FR-001), the repeat's fields and SVG attributes are complete (FR-002, FR-004), a repeat always gets its own inserted column (FR-003), `links.js` filters repeat ids (FR-006), the playground's issue badges, issue focus, selection and readout are covered (FR-009), only the board stops using the back loop (FR-008), and the changed goldens, tests and docs are named (FR-010, FR-012, FR-014).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A new phase MUST run in `layoutBoard` after `placeDecides` and replace, one for one, each arrow whose source column is greater than its target column, keeping the arrow's kind and label. Arrows in one column are not backward. By kind:
  - `invokes` and `emits` (from a processor or a command), and any arrow into a processor (`triggers` from an event or timer, `reads` from a read model or implied read model): the target is repeated and the arrow's `to` becomes the repeat.
  - `reads` and `decides` into a command, and `projects` into a read model: the source is repeated and the arrow's `from` becomes the repeat.
  - `tree` and actor `triggers` cannot run backward: a command's own events and its actor share its column.
- **FR-002**: A repeat MUST be a board node with the id `rep:<n>:<original id>`, where `n` counts repeats in placement order, and:
  - `repeatOf` holding the original's id;
  - the original's `lane`, `kind` and `label`, and its dashed flags `assumed`, `declared`, `implied`, `planned` and `declared: false`;
  - the sub-label `repeat`, or `repeat · <original sub-label>` when the original is dashed for one of those flags (for example `repeat · assumed`, `repeat · not modeled`, `repeat · implied read model`, `repeat · planned`); a hung event's branch label, a slice name and a processor's worker list are not copied;
  - `indent: 26` when it hangs under a command (FR-003), else no indent;
  - no `owner`, `slice`, `notes`, `fullNotes`, `ranges`, `checks` or `triggers`.
  The original keeps its id, so every link into the board, every `@link` and `sourceRanges` still resolve to it.
- **FR-003**: A repeat MUST sit in its original's lane. Placement:
  - Source side: a new column is always inserted at the target's column, so the target and every later box shift one column right; it is shared only by the repeats feeding that same target, stacked as rows when two share a lane.
  - Target side: a new column is always inserted just right of the source; it is shared only by the repeats fed by that same source.
  - Exception: a command's `emits` into an event another command owns puts the repeat in the event lane of the emitting command's own column, below its own events, with no new column, so the arrow runs straight down.
  - The insert MUST NOT rely on `next()`, which returns an existing column without inserting when the lane is free there; the phase uses an insert that always shifts. Backward arrows are collected before any insert, and each insert reads live columns.
  - There MUST be one repeat per original per box it connects to.
- **FR-004**: The SVG MUST draw a repeat with its original's shape and style, its `repeat` sub-label, and a `↻` mark (font size 11, 9 px in from the right edge and 8 px up from the bottom so it clears a read model's underline, in the sub-label's colour: the accent ink on a filled event, else the soft colour) inside the box's bottom-right corner; a repeat's box is 24 px wider when its sub-label sets the width, so the centred sub-label clears the mark; clear of the link badges at the top right and the playground's issue badge at the top left. The legend MUST add the text entry "↻ = repeat of an element drawn elsewhere" when, and only when, the board has a repeat, and the SVG width grows to fit it. The repeat's `.nd` group MUST carry `data-id="rep:<n>:<original id>"`, `data-of="<original id>"`, the original's `data-kind` and `data-label`, and no `data-lines`. It MUST NOT get a DOM `id` attribute, so ids stay unique when links are on. When links are on, a repeat MUST be wrapped in the same link and badges as its original (`opts.links.get(repeatOf)`).
- **FR-005**: The `<desc>` counts of commands, events, read models and processors MUST exclude repeats, and the link count MUST stay equal to today's because each backward arrow is replaced one for one.
- **FR-006**: `check()` and the parse output MUST be unchanged. `entryOf` in `lib/diagram/links.js` MUST leave out `rep:` ids, so `inventory`, `@link` node validation and `linkIssues` are unchanged; that filter is the only change to `links.js`. `linkMap` and `sourceRanges` key on originals and are unchanged.
- **FR-007**: `boardToGraph` MUST drop repeat nodes and point each repeated arrow's end back at its original, so `toMermaid` and `toDot` output is unchanged for every model.
- **FR-008**: `boardEdge` MUST no longer draw a back loop, and `renderBoard`'s bump counter MUST be deleted. `edgePath`'s back branch stays, because `renderGraph` uses it for the other diagrams. The same-column `decides` return arrow (`returnPath`) MUST stay. A test MUST build every example and the guarantee models under every rule set and assert that no edge's source column is greater than its target column.
- **FR-009**: `site/playground.js` MUST treat every copy of an element as that element:
  - `traceBoard` keeps `nodes` keyed by original id and adds a map from each original to its repeat elements. Pointing at, focusing or clicking a copy shows and selects the original's id.
  - `show` lights every copy and walks lineage from every copy. The readout's "Fed by" and "Read by" lists are the union over all copies, named by label, once each. When a repeat is pointed at, the readout says so, for example "TierLimit is a read model (repeat).". A repeat's `aria-label` starts with "repeat of".
  - `pgSel`, `onSelect` and `setBase` always hold the original's id, so a selection survives redraws as long as the original exists.
  - `focusIssue` and `nodeAtCaret` pick originals only; repeats have no `data-lines`. Selecting lights every copy, and `revealNode` scrolls to the original.
  - `paintBadges` paints an original's issue badge on each of its repeats too.
- **FR-010**: Repeats MUST NOT be members of boundary groups or slices. In `docs/ARCHITECTURE.md`:
  - Add a One rule bullet: "A repeat draws an element the model states again where it is used, so arrows run forward in time; it is not a new element and is not counted."
  - Add a bullet to the board section: "An arrow that would run from a later column to an earlier one is drawn from or to a repeat instead: the source is repeated just left of a command or read model it feeds, and the target just right of the processor or command that produces it, or under the second command that records an event; a command's own event keeps its short return arrow."
  - The board section's text is otherwise unchanged; it has no loop-back text today.
  In `EVENTLINE-AXI.md`, "Order on the board" MUST gain one sentence saying a box used before or after its place is drawn again there as a repeat marked `↻`. The comments on `placeReads` ("the arrow loops back"), `boardEdge` ("a curve that loops back when it runs left") and the board header MUST say repeats.
- **FR-011**: `pruneBoard` MUST NOT leave a repeat without arrows. Built: this cannot happen, because an unused read model has no reads and so no repeats, and every read model sits right of the events that feed it except one a policy reads, which is used; `pruneBoard` is unchanged, and the no-backward test runs with `showUnused: false` too.
- **FR-012**: The guarantee goldens MUST be regenerated on purpose with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`. Only `example-rate-limiter.json` (a `TierLimit` repeat and a `request-logged` repeat) and `forms.json` (a `fulfilment-worker` repeat for the backward `reads` from `OrdersToShip`) change, because the goldens hold the `core` board; the PR MUST explain both.
- **FR-013**: Tests in `test/diagram.test.js` that assert today's back loop change on purpose: "decides svg: dotted, routed by column, with a legend entry only when present" asserts the `item-added` to `closeCart` back loop and the `view:TierLimit` to `cmd:makeRequest` arrow; the `view:TierLimit` arrow moves to the repeat's id. Built: `closeCart` in fact sits right of `addItem`, so its arrow was already a forward curve and only the test's comment was wrong. The `boardToGraph` assertion on the `view:TierLimit` edge's style stays, because FR-007 maps repeats back.
- **FR-014**: `node scripts/build-site.js` MUST be rerun; its board image is `twitter-pure.dsl`, which has no repeats, so only the bundle changes. The docs MUST stay one sentence per line with no em dashes, and the `docs-steward` skill MUST be run in maintain mode after the doc changes.
- **FR-015**: Any change to a P0 function (`layoutBoard` and its new phase, `pruneBoard`, `boardToGraph`, `renderBoard`, `boardEdge`, `legendItems`, `entryOf` and `traceBoard`) MUST record `node scripts/bench.js` before and after in the PR, and the new phase MUST carry a Performance & Risk Budget block.

### Out of scope

- Arrows that cross boxes when they run forward: #102. Repeats remove the crossings that backward loops cause, which narrows #102 to forward arrows.
- Moving a shared worker's rule results onto its repeat.
- Any change to the language, the parser or the validation rules.
- Repeats in the containers, data flow, context and deployment diagrams.

### Key Entities

- **Board node**: `{ id, lane, label, col, row, kind, sub, ... }` in `lib/diagram/board.js`; this change adds a repeat node with `repeatOf` (FR-002).
- **Board edge**: `{ from, to, kind, label }`; kinds are `triggers`, `tree`, `emits`, `projects`, `reads`, `invokes`, `decides`. A replaced edge keeps its kind and label and changes one end to the repeat's id.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For `examples/rate-limiter.dsl` under `core` and `workshop`, the `reads` arrow into `makeRequest` runs forward from a repeat of `TierLimit`, and the automation's `emits` arrow runs forward into a repeat of `request-logged`.
- **SC-002**: The same-column `request-logged` return arrow under `makeRequest` and `payment-captured` return arrow under `ingestCharge` stay.
- **SC-007**: The four probe models (`invokesEarlier`, `cmdEmitsEarlierEvent`, `assumedTriggerProjectsLeft`, `sharedWorker`) under `core` and `workshop` have no backward arrow, and each has the repeat FR-001 and FR-003 name.
- **SC-003**: For every example and every rule set, no arrow runs from a later column to an earlier one, checked by a test.
- **SC-004**: The `<desc>` counts, `check()` findings and Mermaid and DOT exports of every example are unchanged.
- **SC-005**: Board build time for the 30 kB bench model stays inside the P0 budget (< 50 ms for parse + check + board).

### Width measurement

Measured on main with a throwaway prototype that inserts one column per repeat as FR-003 places it, and renders with today's `renderBoard`:

| Example | Rule set | Repeats | Columns | Width (px) |
|---|---|---|---|---|
| `rate-limiter.dsl` | `core` | 2 | 7 to 9 | 1972 to 2378 (+406, +21%) |
| `rate-limiter.dsl` | `workshop` | 2 | 9 to 11 | 2505 to 2911 (+406, +16%) |
| `billing.dsl` | both | 0 | unchanged | unchanged |
| `payment-webhook.dsl` | both | 0 | unchanged | unchanged |
| `twitter-pure.dsl` | both | 0 | unchanged | unchanged |

The legend entry adds no width to `rate-limiter.dsl`, whose board is already wider than its legend.
The prototype did not draw the `↻` mark.
Built: a repeat's box is 24 px wider when its sub-label sets its width, so the centred sub-label clears the mark; `rate-limiter.dsl` is 2352 px under `core` (+380, +19%) and 2885 px under `workshop` (+380, +15%).

## Assumptions

- `billing.dsl`, `payment-webhook.dsl` and `twitter-pure.dsl` have no backward arrows today, so their boards do not change.
- The shared-worker and policy-invokes cases have no example today; tests build them from small inline models.
- Lineage tracing keys boxes by `data-id` in a Map, so a repeat cannot share its original's `data-id`; FR-004 gives it its own `data-id` plus `data-of`, and FR-009 changes `traceBoard` to group copies by `data-of`.
- `forms.dsl` in the guarantee fixtures has a backward `reads` arrow from `OrdersToShip` into the shared `fulfilment-worker` under every rule set, so its golden changes.
