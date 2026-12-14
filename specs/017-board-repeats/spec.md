# Feature Specification: Repeat a shared element on the board instead of drawing arrows backward in time

**Feature Directory**: `specs/017-board-repeats`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #106 (https://github.com/bytesbybrandon/eventline/issues/106): the event model board reads left to right as a timeline. When a box later in the board feeds something earlier, the arrow has to run backward, which reads as time going backward and crosses other boxes (#102). Backward arrows come from `from [...]` reads of a read model drawn to the right, `on [...]` reads of an event recorded later (#103 draws these as a loop back), and policies started by a later event. Classic Event Modeling avoids this by repeating an element where it is used. When an arrow's source sits at or right of its target, draw a repeat of the source box just left of the target instead of a backward arrow. A repeat is marked as one and linked to its original: the same link target in SVG, and the playground lights every copy together when any is pointed at. Repeats never count as new elements: counts, outputs and checks are unchanged. Decide in the spec which arrows get repeats and which may still go backward, the repeat's look and legend entry, whether a repeat sits in the same lane as the original, how Mermaid and DOT show repeats, and how this replaces the loop-back route #103 adds for events to the right."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read the board left to right without arrows running back in time (Priority: P1)

A modeler opens the board for `examples/rate-limiter.dsl`.
`makeRequest` reads `TierLimit` with `from [...]`, but `TierLimit` is drawn four columns to its right, so today a dashed arrow loops back across the board.
After this change a repeat of `TierLimit` sits just left of `makeRequest`, marked as a repeat, and its arrow runs forward into the command.

**Why this priority**: the board is a timeline, and an arrow running right to left reads as time running backward and crosses other boxes (#102).

**Independent Test**: Build the board for a model where a command reads a read model, or decides from an event, drawn to its right, and check that no arrow runs from a later column to an earlier one and that a repeat box feeds the command.

**Acceptance Scenarios**:

1. **Given** a command that reads with `from [...]` a read model drawn to its right, **When** the board is drawn, **Then** a repeat of the read model sits left of the command and the `reads` arrow runs from the repeat to the command.
2. **Given** a command that decides with `on [...]` from an event recorded by a later command, **When** the board is drawn, **Then** a repeat of the event sits left of the command and the dotted "decides from" arrow runs from the repeat to the command, in place of #103's loop back.
3. **Given** the kinds of arrow that may still run backward after the clarifications, **When** the board for each example is drawn, **Then** no other arrow runs from a later column to an earlier one. [NEEDS CLARIFICATION: Q1, Q2 and Q3 decide which arrows get repeats.]

---

### User Story 2 - Know a repeat is the same element (Priority: P1)

A modeler sees two `TierLimit` boxes on one board.
The second is marked as a repeat, links where the original links, and pointing at either lights both, so the modeler never mistakes it for a second read model.

**Why this priority**: a repeat that looked like a new element would break the rule that a diagram draws only what the model states.

**Independent Test**: Render the board as SVG with links, and load it in the playground; check the repeat's mark, its link target, and that pointing at either copy lights both.

**Acceptance Scenarios**:

1. **Given** a board with a repeat, **When** it renders as SVG, **Then** the repeat carries the repeat mark and the legend names it. [NEEDS CLARIFICATION: Q4 decides the look and the legend text.]
2. **Given** a board rendered with links, **When** a repeat box is clicked, **Then** it follows the same link target as its original, and links into the board still land on the original.
3. **Given** the playground, **When** any copy of an element is pointed at or selected, **Then** every copy lights, the lineage of every copy lights, and selecting a repeat selects the original's lines in the editor.

---

### User Story 3 - Counts, outputs and checks stay the same (Priority: P2)

A modeler or a script reads the board's description, the exports and the check results.
None of them change their counts because of repeats.

**Why this priority**: the ticket says repeats never count as new elements.

**Independent Test**: Compare the `<desc>` counts, `check()` findings and the Mermaid and DOT exports of each example before and after the change.

**Acceptance Scenarios**:

1. **Given** any model, **When** the board renders as SVG, **Then** the `<desc>` counts of commands, events, read models, processors and links are the same as before this change.
2. **Given** any model, **When** `check()` runs, **Then** its findings are the same as before.
3. **Given** any model, **When** it exports as Mermaid or DOT, **Then** the output follows the clarified rule. [NEEDS CLARIFICATION: Q7 decides whether exports keep one node per element.]

---

### Edge Cases

- A read model nobody declares (`not declared`), an assumed or declared event, or an implied read model is repeated: the repeat keeps the original's style (dashed outline and sub-label) and adds the repeat mark.
- A command reads an event it records itself, such as `request-logged*` under `makeRequest` or `payment-captured*` under `ingestCharge` in `examples/payment-webhook.dsl`: the source sits in the same column. [NEEDS CLARIFICATION: Q3 decides whether #103's return arrow stays.]
- Two targets read the same original: for example `TierLimit` read by two commands to its left. [NEEDS CLARIFICATION: Q6 decides whether each target gets its own repeat.]
- A processor invokes a declared command placed earlier, such as `billing -> charge(cartId)` started by an event recorded after `charge` is drawn: the arrow runs from the processor back to the command. [NEEDS CLARIFICATION: Q2.]
- A policy rule records an event that is already drawn earlier, such as the unnamed automation in `examples/rate-limiter.dsl` that records `request-logged` (column 6 to column 1 under `core`). [NEEDS CLARIFICATION: Q2.]
- One worker serves two policies and the second trigger event sits right of the worker's box: under `core` the solid `triggers` arrow runs back from the event, and under `workshop` the dashed `reads` arrow runs back from `implied:<event>`. [NEEDS CLARIFICATION: Q2.]
- Commands in a loop, where `orderCommands` drops the edge that closes the loop, still have an `on [...]` read of an event to their right; that read gets a repeat like any other.
- `showUnused: false` drops unused read models; nothing reads an unused read model, so no repeat of one exists to drop.
- A repeat carries no notes (`checks`, `from`, `read in`, `rejects`): the notes stay on the original.

## Clarifications

### Session 2026-12-14

Open questions are listed below as Q1 to Q10; answers are recorded here once given.

- Q1 [NEEDS CLARIFICATION]: Which arrows into a box get a repeat of their source?
- Q2 [NEEDS CLARIFICATION]: What happens to backward arrows whose shared element is the target, out of a processor (`invokes`, `emits`) or into a processor shared by several triggers?
- Q3 [NEEDS CLARIFICATION]: Does #103's same-column return arrow, from a command's own event back up to the command, stay or become a repeat?
- Q4 [NEEDS CLARIFICATION]: How does a repeat look, and what does the legend say?
- Q5 [NEEDS CLARIFICATION]: Which lane and column does a repeat sit in?
- Q6 [NEEDS CLARIFICATION]: Does one repeat serve several targets, or does each target get its own?
- Q7 [NEEDS CLARIFICATION]: How do Mermaid and DOT show repeats?
- Q8 [NEEDS CLARIFICATION]: What happens to the back-loop route in `renderBoard` once repeats replace it?
- Q9 [NEEDS CLARIFICATION]: How does the playground treat a repeat: lighting, lineage, readout and click-to-source?
- Q10 [NEEDS CLARIFICATION]: Is a repeat inside its original's boundary bracket and slice, and how does the One rule in `docs/ARCHITECTURE.md` describe it?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: After every box and arrow is placed, the board MUST find each arrow that runs from a column at or right of its target's column, among the kinds chosen in Q1 and Q2, and replace it one for one with a repeat box and an arrow of the same kind and label that runs forward. [NEEDS CLARIFICATION: Q1, Q2, Q3.]
- **FR-002**: A repeat MUST be a board node with its own id that names its original, for example `rep:<n>:<original id>`, a `repeatOf` field holding the original's id, the original's `lane`, `kind`, `label`, `sub` and dashed flags (`assumed`, `declared`, `implied`, `declared: false`), and no notes. The original keeps its id, so every link into the board, every `@link` and `sourceRanges` still resolve to it.
- **FR-003**: A repeat MUST sit where Q5 places it, sharing as Q6 decides. [NEEDS CLARIFICATION: Q5, Q6.]
- **FR-004**: The SVG MUST draw a repeat with the mark and legend entry chosen in Q4, and MUST write the original's `data-id` to a `data-of` attribute on the repeat's `.nd` group. A repeat MUST NOT get a DOM `id` attribute, so ids stay unique when links are on. When links are on, a repeat MUST be wrapped in the same link and badges as its original. [NEEDS CLARIFICATION: Q4.]
- **FR-005**: The `<desc>` counts of commands, events, read models and processors MUST exclude repeats, and the link count MUST stay equal to today's because each backward arrow is replaced one for one.
- **FR-006**: `check()`, `lib/diagram/links.js` (`inventory`, `linkMap`, `sourceRanges`) and the parse output MUST be unchanged; repeats exist only in the board graph and its SVG.
- **FR-007**: Mermaid and DOT exports MUST follow Q7. [NEEDS CLARIFICATION: Q7.]
- **FR-008**: The back-loop path of `edgePath` MUST be handled as Q8 decides. [NEEDS CLARIFICATION: Q8.]
- **FR-009**: `traceBoard` in `site/playground.js` MUST treat every copy of an element as that element, as Q9 decides, and the readout and `aria-label` of a repeat MUST say it is a repeat. [NEEDS CLARIFICATION: Q9.]
- **FR-010**: Boundary brackets, slices and `docs/ARCHITECTURE.md` MUST follow Q10. [NEEDS CLARIFICATION: Q10.]
- **FR-011**: The guarantee goldens MUST be regenerated on purpose with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and the PR MUST explain each changed golden.
- **FR-012**: `node scripts/build-site.js` MUST be rerun so the site board image and bundle match, and the docs MUST stay one sentence per line with no em dashes.
- **FR-013**: Any change to a P0 function (`layoutBoard` and its new phase, `pruneBoard`, `boardToGraph`, `toMermaid`, `toDot`, `renderBoard`, `boardEdge`, `legendItems` and `traceBoard`) MUST record `node scripts/bench.js` before and after in the PR, and the new phase MUST carry a Performance & Risk Budget block.

### Out of scope

- Arrows that cross boxes when they run forward: #102. Repeats remove the crossings that backward loops cause, which narrows #102 to forward arrows.
- Any change to the language, the parser or the validation rules.
- Repeats in the containers, data flow, context and deployment diagrams.

### Key Entities

- **Board node**: `{ id, lane, label, col, row, kind, sub, ... }` in `lib/diagram/board.js`; this change adds a repeat node with `repeatOf`.
- **Board edge**: `{ from, to, kind, label }`; kinds are `triggers`, `tree`, `emits`, `projects`, `reads`, `invokes`, `decides`. A replaced edge keeps its kind and label and changes one end to the repeat's id.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For `examples/rate-limiter.dsl` under `core` and `workshop`, the `reads` arrow from `TierLimit` to `makeRequest` (today column 4 to 1 under `core`, 5 to 1 under `workshop`) runs forward from a repeat of `TierLimit`.
- **SC-002**: For `examples/rate-limiter.dsl`, the arrow from the unnamed automation to `request-logged` (today column 6 to 1 under `core`, 8 to 1 under `workshop`) follows Q2, and the `request-logged` return arrow under `makeRequest` follows Q3.
- **SC-003**: For `examples/payment-webhook.dsl`, the `payment-captured` return arrow under `ingestCharge` follows Q3.
- **SC-004**: For every example and both rule sets, no arrow of a kind Q1 and Q2 give repeats runs from a later column to an earlier one, checked by a test.
- **SC-005**: The `<desc>` counts and `check()` findings of every example are unchanged.
- **SC-006**: Board build time for the 30 kB bench model stays inside the P0 budget (< 50 ms for parse + check + board).

## Assumptions

- `billing.dsl` and `twitter-pure.dsl` have no backward arrows today, so their boards change only if Q3 turns return arrows into repeats.
- The shared-worker and policy-invokes cases have no example today; tests build them from small inline models.
- Lineage tracing keys boxes by `data-id` in a Map, so a repeat cannot share its original's `data-id` without a change to `traceBoard`; FR-004 gives it its own `data-id` plus `data-of`.
