# Feature Specification: Show every route that records a shared event

**Feature Directory**: `specs/035-shared-event-guards`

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
4. **Given** a command that records `choice-made` with `always` and also on `small`, **When** the board is built, **Then** `choice-made` reads `always` (FR-004).

---

### User Story 2 - See every route from other commands that record the same event (Priority: P2)

A modeler has a second command that records an event first placed by another command.
The routes of the second command reach the event and stay readable, including its default route, in every format.

**Why this priority**: the routes already survive across commands today, but the default route is invisible in SVG and the shared box carries the first command's condition only.

**Independent Test**: Draw the two-command model from "Today's behavior" item 4 in every format and confirm `urgent`, `later` and the default route of `override` are each readable.

**Acceptance Scenarios**:

1. **Given** `choose` records `choice-made` on `small` and `override` records it on `urgent`, `later` and `default`, **When** the diagram is drawn in SVG, **Then** one arrow from `override` labelled `urgent · later · default` reaches the event or its repeat, and the box still reads `if small` (FR-003).
2. **Given** the same model, **When** it is drawn in Mermaid or DOT, **Then** the `choice-made` node reads `if small` and one arrow from `override` is labelled `urgent · later · default` (FR-003).

---

### Edge Cases

- A command records an event on one route only: output is unchanged from today (FR-005).
- A command records an event only on its default route: output is unchanged from today (FR-005).
- Two guards that differ only after the clipping length (24 or 30 characters) stay two routes and are not merged (FR-006).
- Routes whose combined text passes 60 characters on the box or 48 on an arrow drop guards from the end, mark the cut with ` · …`, and keep `default` last (FR-012).
- One branch records the same event twice: it is one route, not two.
- A branch that refuses with `reject CODE` records nothing and adds no route.
- One command box written in several declarations (same-name blocks, and same-name commands from different actors, which share one box) lists its routes from all of them in declaration order, then branch order.
- When two of those declarations have the same guard text, the guard appears once, at its first place; `default` appears once and always last, such as `if small · large · default`, because a default in the middle would read as if it came before a guard.
- A repeat of a shared event box keeps today's `repeat` condition; the routes sit on the arrows into it.

## Clarifications

### Session 2026-12-16

- Q: How are several routes of the owning command to one event drawn? → A: One combined condition on the event box, such as `if small · large · default`, keeping the single tree line.
- Q: Which word shows the default route beside other routes? → A: `default`, the keyword the model uses.
- Q: How are several routes from a second command to an event it did not place drawn? → A: One arrow per command and event, labelled with that command's combined routes; the box condition describes only the owning command.
- Q: When `always` is among a command's routes to an event, what does the condition read? → A: `always` alone, as assumed in the draft.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When the command box that owns an event records it on more than one route, the event box MUST carry one combined condition listing every such route in declaration order then branch order, with `default` once and last, written `if ` followed by the routes joined by ` · `, such as `if small · large · default`, and the single tree line from the command MUST stay as today; the one exception is FR-004, where `always` replaces the list.
- **FR-002**: A default route that records the event together with other routes MUST appear in the combined condition or label as the word `default`, never left blank and never folded into the guarded routes; an event that a command records only on its default route keeps today's blank condition or label.
- **FR-003**: A command other than the owning command that records the event MUST draw one arrow to it (or to its repeat), labelled with that command's routes joined by ` · ` with no `if`, such as `urgent · later · default`, in SVG, Mermaid and DOT; the event box condition MUST describe only the owning command's routes.
- **FR-004**: When `always` is among a command's routes to an event, its condition MUST read `always` alone on the box (owning command) or on the arrow (other command), because `always` already covers every route that records anything.
- **FR-005**: A model in which no command box records any event on more than one route MUST produce byte-identical board, SVG, Mermaid and DOT output to main at this branch's base commit (09a5957).
- **FR-006**: Routes MUST be compared by their full guard text before any clipping, so two distinct guards never merge because their clipped text is equal; two such guards stay two routes; because two clipped guards never fit the FR-012 cap together, the second shows as the ` · …` cut rather than vanishing.
- **FR-007**: Box ids MUST stay `evt:<event name>`, so links and anchors into the board keep working.
- **FR-008**: The parsed model, `parse -f json`, `validate` findings and the rule catalogue MUST NOT change.
- **FR-009**: The guarantee goldens that change MUST be only those whose models have a command box recording one event on more than one route: `example-swipe-right.json` and `example-swipe-right-pair-stream.json`, counted on 2026-12-16 over every tracked `.dsl` file and every `eventline` code block in the docs; the PR MUST explain each, and MUST note that the docs site boards drawn from the swipe models in `docs/CONSISTENCY.md` change.
- **FR-010**: `docs/LANGUAGE.md` MUST gain a section "Several routes to one event" under "Primitive 1: Commands", where branches and guards are described, saying how an event recorded on several routes is drawn on the box and on another command's arrow, one sentence per line, no em dashes.
- **FR-012**: The combined box condition MUST be at most 60 characters and the combined arrow label at most 48 characters, twice the single-guard caps, counting the whole text including `if ` and any ` · …`; when the routes do not fit, guards MUST be dropped from the end until the text fits, a ` · …` MUST mark the cut, and `default` MUST stay last because FR-002 wins over the cap, so no route is cut in the middle; for example, guards `amount > limit`, `tier == gold` and `region in blocked` plus a default route make `if amount > limit · tier == gold · region in blocked · default` (62 characters), which becomes `if amount > limit · tier == gold · … · default` (46 characters).
- **FR-013**: `test/board-crossings.test.js` MUST cover the issue's model and the two-command model from "Today's behavior" item 4.
- **FR-011**: The browser bundle `site/eventline.js` MUST stay under the 60,000-byte gzip budget, and the board MUST stay within its P0 budget (parse, check and board under 50 ms at 30 kB).

### Key Entities

- **Route**: one way a command box records an event: a guarded branch (its full guard text), the default branch, or the `always` group; when `always` is among them it stands alone (FR-004).
  A command has one or more routes to each event it records.
- **Owning command**: the command box (`cmd:<name>`) that records an event first in board order, under which the event box hangs; its routes are gathered from every actor and every declaration that shares that box, so `user -> choose --[small]-->` and `admin -> choose --[large]-->` recording the same event show `if small · large`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the issue's model, the words `small`, `large` and the default word each appear for `choice-made` in SVG, Mermaid and DOT output.
- **SC-002**: For `examples/swipe-right.dsl`, no format shows `swiped-right` as conditional on `liked(pairSwipes, targetId)` alone.
- **SC-003**: For the two-command model, every format shows `if small` on `choice-made` and exactly one arrow from `override` to it, labelled `urgent · later · default`.
- **SC-004**: Every example, guarantee model and docs code block other than the swipe-right models gives byte-identical output to main at 09a5957 in all formats.
- **SC-005**: All existing tests pass, apart from the two swipe-right goldens regenerated on purpose.

## Assumptions

- Guards are clipped as today (30 characters on a box condition, 24 on an arrow label), each guard on its own, before they are combined and capped by FR-012.
- Routes are listed in declaration order, then branch order within each declaration, with a repeated guard listed once at its first place and `default` listed once and last; `always` replaces the list (FR-004).
- The change is a board change only and ships as a patch release; the release note goes in the PR body.
- Issue #62 (repeated command names across actors) lands after this feature and rebases onto it; this feature gathers routes per command box as boxes exist at 09a5957 and does not change command identity.
