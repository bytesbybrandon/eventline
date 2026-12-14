# Feature Specification: Draw the to-do read model only under the Event Modeling rule sets

**Feature Directory**: `specs/013-automation-convention`

**Created**: 2026-12-14

**Status**: Approved

**Input**: User description: "Issue #104 (https://github.com/bytesbybrandon/eventline/issues/104): `automation-reads-event` says an event reaches an automation through a read model, and the board draws an implied read model for every event-triggered policy. An automation is a reactor between the read and write sides: the command it calls makes the consistency check against events, so a policy that reacts straight to an event is not wrong. Starting from a to-do read model is an Event Modeling convention that makes pending work visible and resumable. Reword `automation-reads-event` (eventmodeling, slicerm) so the reason is visible, resumable pending work, not consistency; it stays out of core. Draw the implied read model only when the board is drawn under the eventmodeling or slicerm rule sets; under core, draw the event straight into the processor, since the model never stated a read model. Decide in the spec how the board learns the rule set, the edge from event to processor under core and its legend entry, and the docs/ARCHITECTURE.md and glossary wording. Accept when both rule sets draw as above, the rule text is regenerated in docs/RULES.md, and goldens are regenerated on purpose."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The core board draws only what the model states (Priority: P1)

A modeler writes `x-happened { id } -> w -> go(id)` and draws the board with no rule set chosen.
An arrow runs from the `x-happened` box straight into the `w` processor, and no implied read model box appears.

**Why this priority**: a diagram draws only what the model states, and this model states no read model.

**Independent Test**: Build the board for a model with one event-triggered policy that reads nothing, under core, and check there is no `implied:` node and one edge from the event to the processor.

**Acceptance Scenarios**:

1. **Given** an event-triggered policy with no `from [...]`, **When** the board is drawn under core, **Then** there is no `implied:<event>` node and a solid `triggers` edge runs from `evt:<event>` to the processor, labelled with the rule's guard, and the processor sits in the actor row in the column after the event.
2. **Given** an event-triggered policy whose `from [...]` read model is not fed by the trigger event, **When** the board is drawn under core, **Then** the event arrow runs straight into the processor and the read model arrow stays a dashed read.
3. **Given** an event-triggered policy whose `from [...]` read model is fed by the trigger event, **When** the board is drawn under any rule set, **Then** the board is unchanged from today: the event feeds the read model and the read model feeds the processor.
4. **Given** a policy that starts on a timer or on `from [...]` alone, **When** the board is drawn under any rule set, **Then** it is unchanged from today.
5. **Given** a core board with at least one event-to-processor edge, **When** it renders as SVG, **Then** the legend names that edge ("solid arrow from an event = starts an automation"), and lists "implied read model" only when the board has one.
6. **Given** a core board, **When** it is exported to Mermaid or DOT, **Then** the export has the same nodes and edges as the SVG.

---

### User Story 2 - The Event Modeling board draws the to-do read model (Priority: P1)

A modeler who follows Event Modeling draws the same model under the eventmodeling or slicerm rule set.
The board draws the implied read model between the event and the processor, as it does today.

**Why this priority**: the to-do read model is the convention those rule sets teach, and the board should show where it belongs.

**Independent Test**: Build the board for the same model under eventmodeling and slicerm and compare it with today's board.

**Acceptance Scenarios**:

1. **Given** an event-triggered policy with no `from [...]`, **When** the board is drawn under eventmodeling or slicerm, **Then** it draws the board as before this change: an `implied:<event>` node, labelled `implied read model`, fed by the event through a `projects` edge and read by the processor through a `reads` edge, the processor in the column after the implied read model. Tests built with `{ profile: 'eventmodeling' }`, `{ profile: 'slicerm' }` and `{ profile: 'workshop' }` pin this.
2. **Given** the CLI, **When** `eventline-axi diagram eventmodel <file>` or `diagrams <file>` runs with `-p, --profile <name>`, **Then** the board is drawn under that rule set; without it, under core.
3. **Given** the playground, **When** the rule set selector changes, **Then** the board redraws under the chosen rule set, and a shared link with that rule set opens the same board.
4. **Given** the workshop rule set, **When** the board is drawn, **Then** it draws the implied read model, as eventmodeling does.

---

### User Story 3 - The rule says why, not that the model is wrong (Priority: P2)

A modeler runs `validate --profile eventmodeling` on a model with `x-happened { id } -> w -> go(id)`.
The `automation-reads-event` hint explains that a to-do read model makes pending work visible and resumable, and does not claim the automation needs it for consistency.

**Why this priority**: the old reason taught something false: the command the automation calls checks consistency against events.

**Independent Test**: Run `rules` and `validate --profile eventmodeling` and read the text.

**Acceptance Scenarios**:

1. **Given** the catalogue, **When** `rules` runs, **Then** `automation-reads-event` stays in eventmodeling (info) and slicerm (warn) and not in core, and its reason names visible, resumable pending work.
2. **Given** a model that triggers the rule, **When** `validate --profile eventmodeling` runs, **Then** the issue message says the same thing in one line.
3. **Given** the catalogue change, **When** `node scripts/build-rules-doc.js` runs, **Then** `docs/RULES.md` shows the new text.

---

### Edge Cases

- Two policies triggered by the same event under core: each gets its own event-to-processor edge; under eventmodeling they still share one implied read model.
- A named policy with several rules on one trigger: as today (`wireInputs`), its processor box has one unlabelled input edge and its guards sit on its result edges; under core that single input edge comes from the event instead of the implied read model.
- A trigger event nothing records (assumed) or only declared: the assumed or declared event box is still drawn, and the edge starts from it.
- Click-to-source in the playground: under core there is no implied box to tie with the processor; under eventmodeling the tie still resolves to the processor.
- Links between diagrams (`--links`): implied read models have no links today, so nothing changes.

## Clarifications

### Session 2026-12-14

- Q: How does the board learn the rule set? → A: A `profile` option on `render` and `buildBoard`, defaulting to core; `-p, --profile` on the CLI `diagram` and `diagrams` commands; the playground passes its selector value.
- Q: What edge runs from the event to the processor under core? → A: The existing `triggers` kind, the solid arrow a timer uses, labelled with the rule's guard.
- Q: What does the legend show? → A: A conditional entry "solid arrow from an event = starts an automation" when such an edge exists, and "implied read model" only when the board has one.
- Q: Does workshop draw the implied read model? → A: Yes, like eventmodeling.
- Q: What wording do the rule and docs use? → A: The draft: the rule reason says Event Modeling starts an automation from a to-do read model that lists the pending work, so the work is visible and resumable after a failure or restart; starting straight from the event is valid because the command checks consistency against events, but the pending work is then visible nowhere. The title stays. ARCHITECTURE, LANGUAGE and a new GLOSSARY "To-do read model" entry follow; final text is reviewed in the PR.
- Q: What do callers that pass no rule set get? → A: Core everywhere, including the site home page board; goldens record core only; the PR release note marks the drawing change.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The board builder MUST draw an implied read model for an event-triggered policy only when the board is drawn under a rule set that teaches the to-do read model (workshop, eventmodeling and slicerm). Under core it MUST NOT add an `implied:` node.
- **FR-002**: Under core, wherever the board would have drawn `event -> implied read model -> processor`, it MUST draw one edge from the event box to the processor box and place the processor in the actor row in the column after the event, of the existing `triggers` kind (the solid arrow a timer uses to wake its processor), labelled as the input edge is labelled today (the rule's guard for an unnamed policy, none for a named one).
- **FR-003**: The SVG legend MUST add "solid arrow from an event = starts an automation" only when the board has an event-to-processor `triggers` edge, and MUST list "implied read model" only when the board has an implied node. Every other legend entry stays as it is today.
- **FR-004**: The rule set MUST reach the board through the library `render` call, the CLI `diagram` and `diagrams` commands, and the playground; the default MUST be core, the same default `validate` uses. The library takes `opts.profile` on `render(model, kind, format, theme, opts)` and `buildBoard(model, { profile })`; the CLI `diagram` and `diagrams` commands take `-p, --profile <name>` with the values `validate` takes, and reject an unknown one; the playground passes its rule set selector value in its render options. An unknown profile passed to `render` MUST throw, as `check` does.
- **FR-005**: The Mermaid and DOT exports MUST follow the same rule set as the SVG.
- **FR-006**: `automation-reads-event` MUST keep its id, profiles and severities (eventmodeling info, slicerm warn, absent from core); its reason, fix and issue message MUST say that a to-do read model makes pending work visible and resumable, and MUST NOT say the automation needs it for consistency. `docs/RULES.md` MUST be regenerated with `node scripts/build-rules-doc.js`.
- **FR-007**: `docs/ARCHITECTURE.md` ("One rule" and the board placement notes), `docs/LANGUAGE.md` (policy shorthand), `docs/EVENT-MODELING.md`, `docs/GLOSSARY.md`, `EVENTLINE-AXI.md` (the new CLI option and the line at about line 96 saying the board draws an implied read model), the home page board in `site/index.html` (its alt text, which says each processor reads an implied read model, and its `width` and `height`, which follow the rebuilt `site/assets/eventmodel.svg`), the header comment of `lib/diagram/board.js`, the comment above `needsImpliedReadModel` in `lib/diagram/board.js`, and the comment above `automationReadsEvent` in `lib/rules/profile.js` MUST describe the new behaviour, one sentence per line, no em dashes. The ARCHITECTURE bullet that says "no edge runs from an event into a processor" MUST say that under core one does, as a solid `triggers` arrow. `docs/GLOSSARY.md` gains a "To-do read model" entry naming it as the Event Modeling convention. `docs/LANGUAGE.md` no longer says the shorthand means reading through a read model: the automation reacts to the event, and the command it calls checks against events.
- **FR-008**: The guarantee goldens MUST be regenerated on purpose with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and the PR MUST name each changed golden and why it changed.
- **FR-009**: `lib/index.js` and everything it reaches MUST stay pure; only the CLI side reads the rule set option from the command line.
- **FR-010**: The functions this changes that are P0 (`gateOf`, `render`, `buildBoard`) MUST keep their budgets, and the PR MUST carry `node scripts/bench.js` tables from before and after.
- **FR-011**: The CLI `diagram` and `diagrams` commands MUST print one clean `error: Unknown profile ...` line and exit 1 for an unknown rule set; `diagrams` MUST NOT rethrow it with a stack trace, as `runAll` does today for other errors.
- **FR-012**: `buildBoard`'s WeakMap cache MUST key on the rule set as well as `showUnused`, so a core board and an eventmodeling board of the same model never share an entry; its Caching budget line MUST say so.
- **FR-013**: The existing tests in `test/diagram.test.js` that encode the old drawing as the default ("an event reaches an automation only through a read model", "two policies on one event share an implied read model; ...", "an event nobody records still reaches its automation through an implied read model") MUST move to `{ profile: 'eventmodeling' }`, and inverted versions MUST cover core.

### Key Entities

- **Rule set (profile)**: one of `core`, `workshop`, `eventmodeling`, `slicerm`, as in `lib/rules/catalogue.js` `PROFILES`.
- **Implied read model**: board node `implied:<event>`, `kind: 'view'`, `implied: true`, drawn dashed; today one per triggering event, shared by every policy that event triggers.
- **Event-to-processor edge**: a new board edge from `evt:<event>` to a processor, drawn only under core.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For every example and guarantee fixture with an event-triggered policy, the core board has no `implied:` node; tests under `{ profile: 'eventmodeling' }`, `slicerm` and `workshop` assert the implied read model, its `projects` and `reads` edges and the processor column as before this change.
- **SC-002**: `rules` and `docs/RULES.md` show the new `automation-reads-event` text, and the rule still fires on the same models at the same severities.
- **SC-003**: All tests pass. Goldens change in exactly two ways: the core board of fixtures with an event-triggered policy that reads no read model fed by its trigger, and the `check` section of the six goldens where `automation-reads-event` fires (`example-billing`, `example-payment-webhook`, `example-rate-limiter`, `example-twitter-pure`, `forms`, `unscoped`), because its message changes.
- **SC-004**: `node scripts/bench.js` shows no budget breach.

## Assumptions

- The default rule set everywhere stays core, so library callers that pass nothing see the new core drawing; the release note in the PR says so.
- The site's home page board (`site/assets/eventmodel.svg`) and gallery are drawn under core like every other default.
- The guarantee goldens record the core board only; eventmodeling and slicerm boards are covered by unit tests.
- Out of scope: repeat boxes instead of backward arrows (#106) and arrows crossing boxes (#102).
