# Feature Specification: Show every route that records a shared event

**Feature Directory**: `specs/034-shared-event-guards`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #63 (https://github.com/bytesbybrandon/eventline/issues/63): Preserve every branch guard when several branches emit the same event. A shared event node keeps only the first branch guard, so the board can state a narrower condition than the model. Preserve the guarded and default routes to the shared event, and do not imply that the event is recorded only when the first guard holds. Cover repeated events within one command, across commands and across export formats."

## Today's behavior

Measured on 2026-12-16 in this copy, on main at eventline-axi 1.18.0, with the issue's model `user -> choose(id) --[small]--> [choice-made { id }] --[large]--> [choice-made { id }] --[default]--> [choice-made { id }]`.

1. `parse` keeps all three branches on the command, and `validate` exits 0 with info findings only.
2. The board has one `evt:choice-made` box with the condition `if small` and one unlabelled tree line from `cmd:choose`.
   The `large` route and the default route appear nowhere in the board, the SVG, Mermaid or DOT.
3. Two causes combine.
   The event box takes its condition from whichever branch placed it first.
   The arrow from the command that owns the box (the one that records it first) never carries a label, so its three routes are one identical arrow and two of them are dropped as duplicates.
4. Across commands, a second command `admin -> override(id)` recording `choice-made` on `urgent`, `later` and `default` gets a repeat box with three arrows labelled `urgent`, `later` and blank.
   In SVG the three arrows share one path, so the default arrow is invisible under the other two, and the original box still reads `if small`.
   Mermaid and DOT draw three parallel arrows to the one `choice-made` node, which still reads `if small`.
5. Two blocks of the same command (`user -> choose(id) --[small]--> ...` and `user -> choose(id) --[large]--> ...`) are merged into one command and show only `if small`.
6. A command with `--[always]--> [choice-made { id }]` and `--[small]--> [choice-made { id }]` shows `if small`, although `always` records the event on every route.
7. The shipped examples `examples/swipe-right.dsl` and `examples/swipe-right-pair-stream.dsl` hit the defect: `swiped-right` is recorded on the `liked(pairSwipes, targetId)` route and on the default route, and the board shows it as `if liked(pairSwipes, targetId)` only.
   Their guarantee goldens `test/fixtures/guarantee/example-swipe-right.json` and `test/fixtures/guarantee/example-swipe-right-pair-stream.json` record that condition.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See every route of one command that records an event (Priority: P1)

A modeler writes a command whose guarded branches and default branch record the same event.
The board, SVG, Mermaid and DOT show every one of those routes, so nobody reads the event as recorded only when the first guard holds.

**Why this priority**: this is the issue, and the shipped swipe-right example shows the wrong condition today.

**Independent Test**: Draw the issue's model in every format and confirm `small`, `large` and the default route all appear for `choice-made`.

**Acceptance Scenarios**:

1. **Given** the issue's model, **When** the event model diagram is drawn in SVG, Mermaid or DOT, **Then** `choice-made` shows the `small`, `large` and default routes of `choose`, in branch order (FR-001, FR-002).
2. **Given** `examples/swipe-right.dsl`, **When** the board is built, **Then** `swiped-right` shows both the `liked(pairSwipes, targetId)` route and the default route, and `pair-matched` still shows only `liked(pairSwipes, targetId)` (FR-001, FR-002).
3. **Given** two blocks of the same command, one recording `choice-made` on `small` and one on `large`, **When** the board is built, **Then** `choice-made` shows both routes (FR-001).
4. **Given** a command that records `choice-made` with `always` and also on `small`, **When** the board is built, **Then** `choice-made` does not read as recorded only when `small` holds (FR-004).

---

### User Story 2 - See every route from other commands that record the same event (Priority: P2)

A modeler has a second command that records an event first placed by another command.
The routes of the second command reach the event and stay readable, including its default route, in every format.

**Why this priority**: the routes already survive across commands today, but the default route is invisible in SVG and the shared box carries the first command's condition only.

**Independent Test**: Draw the two-command model from "Today's behavior" item 4 in every format and confirm `urgent`, `later` and the default route of `override` are each readable.

**Acceptance Scenarios**:

1. **Given** `choose` records `choice-made` on `small` and `override` records it on `urgent`, `later` and `default`, **When** the diagram is drawn in SVG, **Then** each of the three `override` routes is readable and none is hidden under another (FR-003).
2. **Given** the same model, **When** it is drawn in Mermaid or DOT, **Then** the routes of `choose` and of `override` are each shown and attributed to their own command (FR-003).

---

### Edge Cases

- A command records an event on one route only: output is unchanged from today (FR-005).
- A command records an event only on its default route: output is unchanged from today (FR-005).
- Two guards that differ only after the clipping length (24 or 30 characters) stay two routes and are not merged (FR-006).
- One branch records the same event twice: it is one route, not two.
- A branch that refuses with `reject CODE` records nothing and adds no route.
- A repeat of a shared event box keeps today's `repeat` condition; the routes sit on the arrows into it.

## Clarifications

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When one command records an event on more than one route, the diagram MUST show every such route of that command, in branch order, with no route dropped as a duplicate. [NEEDS CLARIFICATION: How are several routes of the owning command to one event drawn? Options: one combined condition on the event box such as `if small · large · default` with the single tree line kept; one labelled arrow per route in place of the tree line; or a neutral box condition such as `3 routes` with the routes listed in the command's notes.]
- **FR-002**: A default route that records the event together with guarded routes MUST be shown as its own route, never left blank and never folded into the guarded routes. [NEEDS CLARIFICATION: Which word shows the default route? Options: `default`, the keyword the model uses; `otherwise`; or `else`.]
- **FR-003**: When another command records an event that a different command placed, every route of that other command MUST stay visible and readable in SVG, Mermaid and DOT, including its default route. [NEEDS CLARIFICATION: How are several routes from a second command drawn? Options: one arrow per command and event whose label combines that command's routes in the FR-001 and FR-002 format, with the box condition describing only the owning command; one arrow per route as today, with the default arrow labelled and spread so arrows do not overlap; or the first option plus, in Mermaid and DOT, moving the owning command's condition from the node onto its arrow.]
- **FR-004**: When a command records an event with `always` and on a guarded route, the diagram MUST show the `always` route and MUST NOT show the event as recorded only on the guarded route.
- **FR-005**: A model in which no command records any event on more than one route MUST produce byte-identical board, SVG, Mermaid and DOT output to main.
- **FR-006**: Routes MUST be compared by their full guard text before any clipping, so two distinct guards never merge because their clipped text is equal.
- **FR-007**: Box ids MUST stay `evt:<event name>`, so links and anchors into the board keep working.
- **FR-008**: The parsed model, `parse -f json`, `validate` findings and the rule catalogue MUST NOT change.
- **FR-009**: The guarantee goldens that change MUST be only those whose models record one event on more than one route of a command, expected to be `example-swipe-right.json` and `example-swipe-right-pair-stream.json`, and the PR MUST explain each.
- **FR-010**: `docs/LANGUAGE.md`, or the doc that describes how the board draws guards, MUST say how an event recorded on several routes is drawn, one sentence per line, no em dashes.
- **FR-011**: The browser bundle `site/eventline.js` MUST stay under the 60,000-byte gzip budget, and the board MUST stay within its P0 budget (parse, check and board under 50 ms at 30 kB).

### Key Entities

- **Route**: one way a command records an event: a guarded branch (its full guard text), the default branch, or the `always` group.
  A command has one or more routes to each event it records.
- **Owning command**: the command that records an event first in board order, under which its box hangs; its routes are drawn on the tree line under it today.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the issue's model, the words `small`, `large` and the default word each appear for `choice-made` in SVG, Mermaid and DOT output.
- **SC-002**: For `examples/swipe-right.dsl`, no format shows `swiped-right` as conditional on `liked(pairSwipes, targetId)` alone.
- **SC-003**: For the two-command model, each of the four routes into `choice-made` can be found in the SVG at a distinct position, and in Mermaid and DOT on an element tied to its own command.
- **SC-004**: Every example and guarantee model other than the two swipe-right models gives byte-identical output to main in all formats.
- **SC-005**: All existing tests pass, apart from the two swipe-right goldens regenerated on purpose.

## Assumptions

- Guards are clipped as today (30 characters on a box condition, 24 on an arrow label), each guard on its own, before they are combined.
- When `always` is among a command's routes to an event, the condition reads `always` alone, because `always` already covers every route that records anything; this is a reading of what the model states, and the owner may override it at the spec review.
- The order of routes is the order of the branches in the source, with `always` last as the model lists it.
- The change is a board change only and ships as a patch release; the release note goes in the PR body.
- Issue #62 (repeated command names across actors) changes command identity in the same file at the same time; this feature changes only how routes to an event are shown and keeps today's command identity, and whichever lands second rebases.
