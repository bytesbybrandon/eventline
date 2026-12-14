# Feature Specification: Repeat a shared element on the board instead of drawing arrows backward in time

**Feature Directory**: `specs/017-board-repeats`

**Created**: 2026-12-14

**Status**: Draft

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
5. **Given** a command that reads an event it records itself, **When** the board is drawn, **Then** #103's short return arrow in the same column stays.

---

### User Story 2 - Know a repeat is the same element (Priority: P1)

A modeler sees two `TierLimit` boxes on one board.
The second is drawn as a stacked card with the sub-label `repeat`, links where the original links, and pointing at either lights both, so the modeler never mistakes it for a second read model.

**Why this priority**: a repeat that looked like a new element would break the rule that a diagram draws only what the model states.

**Independent Test**: Render the board as SVG with links, and load it in the playground; check the repeat's look, its link target, and that pointing at either copy lights both.

**Acceptance Scenarios**:

1. **Given** a board with a repeat, **When** it renders as SVG, **Then** the repeat is the original's shape with a second outline offset behind it, its sub-label starts with `repeat`, and the legend has the entry "stacked box = repeat of an element drawn elsewhere".
2. **Given** a board with no repeat, **When** it renders as SVG, **Then** the legend has no repeat entry.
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

- A read model nobody declares (`not declared`), an assumed or declared event, an implied read model or a command that is `not modeled` is repeated: the repeat keeps the original's style (dashed outline) and its sub-label reads `repeat · <original sub-label>`, for example `repeat · assumed`.
- A command reads an event it records itself, such as `request-logged*` under `makeRequest` or `payment-captured*` under `ingestCharge` in `examples/payment-webhook.dsl`: the same-column return arrow stays (FR-008).
- Two commands to the left of `TierLimit` both read it: each gets its own repeat (FR-003).
- One target reads two originals drawn to its right: both repeats share the one column inserted before the target, in their own lanes, stacked as rows when they share a lane (FR-003).
- A processor invokes a declared command placed earlier, such as `billing -> charge(cartId)` started by an event recorded after `charge` is drawn: `charge` is repeated right of the processor (FR-001).
- A policy rule records an event already drawn earlier, such as the unnamed automation in `examples/rate-limiter.dsl` that records `request-logged`: `request-logged` is repeated right of the automation (FR-001).
- One worker serves two policies and the second trigger sits right of the worker's box: the worker is repeated right of that trigger, and only the backward arrow moves to the repeat; the rule's results keep their arrows from the original box, which run forward.
- Commands in a loop, where `orderCommands` drops the edge that closes the loop, still have an `on [...]` read of an event to their right; that read gets a repeat like any other.
- `showUnused: false` drops unused read models; nothing reads an unused read model, so no repeat of one exists to drop.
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

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A new phase MUST run in `layoutBoard` after every box and arrow is placed (after `placeDecides`) and replace, one for one, each arrow whose source column is greater than its target column. When the arrow's kind is `invokes` or `emits`, or its target is a processor (`kind: 'policy'`), the target is repeated just right of the source and the arrow's `to` becomes the repeat. Otherwise (`reads`, `decides`, `projects`, `triggers` from a read model or event into a command or read model) the source is repeated just left of the target and the arrow's `from` becomes the repeat. The arrow keeps its kind and label.
- **FR-002**: A repeat MUST be a board node with the id `rep:<n>:<original id>`, where `n` counts repeats in placement order, a `repeatOf` field holding the original's id, the original's `lane`, `kind`, `label` and dashed flags (`assumed`, `declared`, `implied`, `declared: false`), the sub-label `repeat` or `repeat · <original sub-label>`, and no notes, ranges or `fullNotes`. The original keeps its id, so every link into the board, every `@link` and `sourceRanges` still resolve to it.
- **FR-003**: A repeat MUST sit in its original's lane. On the input side it sits in a column inserted just left of the target, shared by every repeat that feeds that target and stacked as rows when two share a lane; on the target side it sits in the column after the source in its lane, inserted when that cell is taken. Columns are inserted with the grid's `next()` so every later box shifts right. There MUST be one repeat per original per box it connects to.
- **FR-004**: The SVG MUST draw a repeat as its original's shape with a second outline offset behind it, and MUST add the legend entry "stacked box = repeat of an element drawn elsewhere" when, and only when, the board has a repeat; the SVG width grows to fit it. The repeat's `.nd` group MUST carry `data-of="<original id>"` and MUST NOT get a DOM `id` attribute, so ids stay unique when links are on. When links are on, a repeat MUST be wrapped in the same link and badges as its original.
- **FR-005**: The `<desc>` counts of commands, events, read models and processors MUST exclude repeats, and the link count MUST stay equal to today's because each backward arrow is replaced one for one.
- **FR-006**: `check()`, `lib/diagram/links.js` (`inventory`, `linkMap`, `sourceRanges`) and the parse output MUST be unchanged; repeats exist only in the board graph and its SVG.
- **FR-007**: `boardToGraph` MUST drop repeat nodes and point each repeated arrow's end back at its original, so `toMermaid` and `toDot` output is unchanged for every model.
- **FR-008**: The back-loop branch of `edgePath` and the bump counter in `renderBoard` MUST be deleted. The same-column `decides` return arrow (`returnPath`) MUST stay. A test MUST build every example under every rule set and assert that no edge's source column is greater than its target column.
- **FR-009**: `traceBoard` in `site/playground.js` MUST treat every copy of an element as that element: pointing at or selecting any copy lights every copy and walks lineage from every copy; the readout and `aria-label` of a repeat say it is a repeat, for example "TierLimit is a read model (repeat)."; selecting a repeat selects its original's lines; and when the caret selects an element, every copy lights and the board scrolls to the original.
- **FR-010**: Repeats MUST NOT be members of boundary groups or slices. `docs/ARCHITECTURE.md` MUST add a One rule bullet: "A repeat draws an element the model states again where it is used, so arrows run forward in time; it is not a new element and is not counted." The board section MUST describe the repeat rule in place of an arrow looping back, and keep the same-column return arrow.
- **FR-011**: The guarantee goldens MUST be regenerated on purpose with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and the PR MUST explain each changed golden.
- **FR-012**: `node scripts/build-site.js` MUST be rerun so the site board image and bundle match, and the docs MUST stay one sentence per line with no em dashes.
- **FR-013**: Any change to a P0 function (`layoutBoard` and its new phase, `boardToGraph`, `renderBoard`, `boardEdge`, `edgePath`, `legendItems` and `traceBoard`) MUST record `node scripts/bench.js` before and after in the PR, and the new phase MUST carry a Performance & Risk Budget block.

### Out of scope

- Arrows that cross boxes when they run forward: #102. Repeats remove the crossings that backward loops cause, which narrows #102 to forward arrows.
- Moving a shared worker's rule results onto its repeat.
- Any change to the language, the parser or the validation rules.
- Repeats in the containers, data flow, context and deployment diagrams.

### Key Entities

- **Board node**: `{ id, lane, label, col, row, kind, sub, ... }` in `lib/diagram/board.js`; this change adds a repeat node with `repeatOf`.
- **Board edge**: `{ from, to, kind, label }`; kinds are `triggers`, `tree`, `emits`, `projects`, `reads`, `invokes`, `decides`. A replaced edge keeps its kind and label and changes one end to the repeat's id.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For `examples/rate-limiter.dsl` under `core` and `workshop`, the `reads` arrow into `makeRequest` runs forward from a repeat of `TierLimit`, and the automation's `emits` arrow runs forward into a repeat of `request-logged`.
- **SC-002**: The same-column `request-logged` return arrow under `makeRequest` and `payment-captured` return arrow under `ingestCharge` stay.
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

## Assumptions

- `billing.dsl`, `payment-webhook.dsl` and `twitter-pure.dsl` have no backward arrows today, so their boards do not change.
- The shared-worker and policy-invokes cases have no example today; tests build them from small inline models.
- Lineage tracing keys boxes by `data-id` in a Map, so a repeat cannot share its original's `data-id`; FR-004 gives it its own `data-id` plus `data-of`, and FR-009 changes `traceBoard` to group copies by `data-of`.
