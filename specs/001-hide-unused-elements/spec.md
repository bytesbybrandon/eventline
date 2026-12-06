# Feature Specification: Hide unused elements by default

**Feature Directory**: `specs/001-hide-unused-elements`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Hide unused elements by default, with an opt-in show-unused toggle. GitHub issue 74: https://github.com/bytesbybrandon/eventline/issues/74. The board draws every declared element, including read models that nothing reads. A read model that no command reads with from [...], no policy reads or starts from, and no @trigger reaches adds clutter. Hide these by default, add a checkbox to show unused elements, cascade to events and actors whose only consumers are hidden, keep arrows hidden with their target, and decide whether a fully unconsumed event stays visible and whether the system context view and CLI output are affected."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Hide read models nothing reads (Priority: P1)

A person opens a model whose board includes read models that no command, policy or trigger reaches. The board leaves those read models out, so the remaining picture shows only the paths someone actually uses. A control labelled for unused elements lets the person bring them back for a check.

**Why this priority**: This is the core complaint. Unused read models are the most common clutter, and hiding them alone makes the board easier to read.

**Independent Test**: Open a model that declares one read model read by a command and one read model nothing reads. The default board shows only the used one. Toggling the control shows both, with the same boxes and arrows as today.

**Acceptance Scenarios**:

1. **Given** a model with a used read model and an unused read model, **When** the board draws, **Then** the unused read model and every arrow into it are absent.
2. **Given** that same board, **When** the person turns on the show-unused control, **Then** the unused read model and its arrows appear exactly as they do today.
3. **Given** the show-unused control is on, **When** the person turns it off, **Then** the unused read model and its arrows disappear again.
4. **Given** a read model reached by a command, a policy, a policy rule, or an `@trigger`, **When** the board draws, **Then** that read model is always shown.

---

### User Story 2 - Cascade hiding to events and actors (Priority: P2)

A person models an event that only feeds a read model nothing reads. Hiding the read model leaves the event pointing at nothing, so the event hides too. If an actor reaches only hidden commands, the actor hides with them. The cascade stops at anything with a real consumer or at a modeling gap.

**Why this priority**: Without the cascade, hiding a read model leaves orphan boxes and arrows, which is worse than the clutter it removes.

**Independent Test**: Open a model where one event projects only into an unused read model, one event has no consumers at all, and one actor triggers a command whose only event is hidden. The default board hides the first event and the actor, and keeps the second event visible.

**Acceptance Scenarios**:

1. **Given** an event whose only consumer is an unused read model, **When** the board draws, **Then** the event and the arrow from it to the hidden read model are absent.
2. **Given** an emitted event that nothing consumes, **When** the board draws, **Then** the event remains visible, because it may be a real modeling gap.
3. **Given** a command whose every emitted event is hidden, **When** the board draws, **Then** the command is absent even when an actor triggers it.
4. **Given** an actor whose every command is absent, **When** the board draws, **Then** the actor is absent, while an actor with at least one visible command stays.
5. **Given** the show-unused control is on, **When** the board draws, **Then** every element the cascade hid appears with its arrows.

---

### User Story 3 - One board, no change to the model (Priority: P3)

A person reads the same model on the homepage playground and in the modeling app. Both honor the show-unused choice the same way, the model text and its validation findings are unchanged, and other diagrams and CLI output still show everything the model states.

**Why this priority**: A view filter must not become a second interpretation of the model or make the two browser surfaces disagree.

**Independent Test**: Load the same model in the playground and the app. Compare the default boards and the boards after toggling. Run validation and the CLI read-model list, and confirm neither changed.

**Acceptance Scenarios**:

1. **Given** the same model, **When** it is drawn in the playground and in the app, **Then** both default boards contain the same elements and both toggles produce the same result.
2. **Given** a model with unused elements, **When** the person runs validation, **Then** findings are the same as before the feature.
3. **Given** a model with unused elements, **When** the person draws a system context, containers, data flow, deployment or context map diagram, **Then** that diagram is unchanged.
4. **Given** a model with unused elements, **When** the person runs a CLI command that lists or checks elements, **Then** the output is unchanged.
5. **Given** the person turned the show-unused control on, **When** they reload the page or switch models, **Then** the choice is still on, and a reader with no saved choice still starts filtered.

---

### Edge Cases

- A model where every read model is unused leaves the rest of the board intact, and the toggle reveals all of them.
- An implied read model is always shown, because the model already draws it only to explain a policy.
- A declared event that nothing records and nothing consumes is not drawn today, and the feature does not start drawing it.
- An event with several consumers stays visible while at least one consumer is visible.
- A slice or group with no visible members is omitted from the filtered board.
- Turning the toggle off while an unused element is selected or traced clears that selection or trace without changing the model.
- A shared link opens with the show-unused control off, so every reader sees the filtered board first.
- A read model that exists only because a policy's rule has no worker stays shown with the policy.
- A timer or processor that no rule can reach cannot occur, because the board draws those only from a policy.

**Given** an event projected into an unused read model and also checked by a visible command, **When** the board draws, **Then** the event and the command stay visible and only the unused read model is hidden.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The board MUST treat a read model as unused when no command reads it with `from [...]`, no policy rule reads it, no policy starts from it, and no `@trigger` reaches it.
- **FR-002**: The event model board in the playground and the modeling app MUST hide every unused read model and every arrow into it by default.
- **FR-003**: The event model board MUST provide a control, off by default, that shows unused elements when turned on.
- **FR-004**: The control MUST be a checkbox with the visible label `Show unused elements`, reachable by keyboard and pointer. A keyboard user MUST be able to reach it with Tab and toggle it with Space.
- **FR-005**: Turning the control on MUST draw the board exactly as it draws today, including every hidden element, arrow and note.
- **FR-006**: The board MUST treat an event as unused when nothing records it, nothing checks it, and every read model or policy that consumes it is unused. An emitted event with no consumers at all MUST stay visible as a kept modeling gap.
- **FR-007**: The board MUST prune a dead branch upstream from a hidden read model in this order: (1) remove unused read models, (2) remove events whose only consumers are hidden read models or policies, except events with no consumers at all, (3) remove commands when every event they emit is hidden, (4) remove actors when every command they trigger is hidden. A command stays visible when at least one emitted event is visible, and an actor stays visible when at least one command is visible.
- **FR-008**: The board MUST keep every implied read model, unnamed processor, timer and named policy visible, because each is drawn only to explain a visible policy.
- **FR-009**: Hiding an element MUST also hide the arrows and notes that belong only to that element. A slice or group that has no visible members after filtering MUST be omitted from the filtered board.
- **FR-010**: The show-unused choice MUST apply to the event model board in both the homepage playground and the modeling app.
- **FR-011**: The show-unused choice MUST NOT change the model text, validation findings, shared link contents, system diagrams or CLI output.
- **FR-012**: The board MUST remember the show-unused choice in the browser so it survives reloads and model switches, and a reader with no saved choice MUST get the filtered board, including when opening a shared link.
- **FR-013**: The saved choice MUST be a preference only: it MUST NOT be written into the model, exported with it, or carried in a shared link.
- **FR-014**: Recomputing the board after the toggle MUST stay within the existing interactive P0 budget: under 50 ms at 30 kB of DSL.
- **FR-015**: The filter MUST be a view-only projection. The library render MUST continue to draw the full model by default when no filter option is set, and the UI MUST make the filtered state explicit through the control. The model remains the source of truth.

### Key Entities *(include if feature involves data)*

- **Board element**: A box the board draws, such as an actor, command, event, read model, processor or timer.
- **Usage state**: Whether an element is used, unused, or in a chain hidden only because everything it feeds is unused.
- **Show-unused preference**: The two-state choice that determines whether unused elements are drawn. It is saved per browser, not part of any model.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a model that declares at least one unused read model, the default board shows zero unused read models.
- **SC-002**: Turning the show-unused control on reproduces the pre-feature board exactly: the same element count, arrow count and labels for the same model.
- **SC-003**: No read model, event, command or actor with a visible consumer is ever hidden.
- **SC-004**: Validation findings and CLI output for every example model are byte-for-byte unchanged.
- **SC-005**: The default board for the examples renders within the existing P0 interactive budget (under 50 ms at 30 kB of DSL), and the browser bundle stays within its 60 kB gzip budget.
- **SC-006**: A person can find and operate the control with the keyboard alone by tabbing to it and pressing Space, and its label names what it shows.

## Assumptions

- Unused means nothing consumes the element directly. It does not mean undeclared or invalid.
- A read model with an `@trigger` is used, because a person or system reaches it directly.
- An emitted event that nothing consumes stays visible by default as a kept modeling gap, because its isolation is likely a modeling gap, not noise.
- Commands and actors become hidden only through the cascade in FR-007, not on their own.
- The system context, containers, data flow, deployment and context map diagrams are out of scope and keep every element.
- CLI commands are out of scope, so their output is unchanged.
- The show-unused choice is saved per browser and is not saved with the model or carried in a shared link.
- The existing board loading behaviour stays as it is; this feature only decides which elements the board draws after it loads.
- The library render keeps the full model by default. The filtered default applies only to the playground and app view.

## Clarifications

### Session 2026-12-05

- Q: Should the default board hide an emitted event that has no consumers at all? A: Keep it visible. An isolated event is likely a modeling gap, so the toggle only hides read-model chains.
- Q: When an unused read-model chain is hidden, should the cascade also remove the feeding events, their commands, and finally the actors, so the dead branch disappears entirely? A: Prune the whole branch. Remove the read model, then events whose only consumers are hidden, then commands with no visible event, then actors with no visible command.
- Q: Should the show-unused choice persist after a reload or a model switch, or reset to off each time? A: Remember it per browser. It survives reloads and model switches, and a reader with no saved choice starts filtered.

