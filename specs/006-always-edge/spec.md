# Feature Specification: Events recorded on every outcome with `--[always]-->`

**Feature Directory**: `specs/006-always-edge`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #57 (https://github.com/bytesbybrandon/eventline/issues/57): Record events on every outcome with --[always]-->."
The issue text, including the owner's decision on refusals, is the source for this spec.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Write an event that every outcome records (Priority: P1)

A modeler writes a command whose branches are exclusive, and wants one event recorded whatever branch runs, such as `navigation-attempted` beside `navigation-succeeded`, `navigation-failed` and `navigation-blocked`.
Today they must repeat the event in every branch, which is noisy and easy to miss when a branch is added.
They write it once as `--[always]--> [navigation-attempted { key }]`, or the short form `-[always]-> [...]`, and the model treats it as recorded together with whichever branch runs, in the same write.

**Why this priority**: This is the feature; everything else describes how the rest of eventline understands it.

**Independent Test**: Parse the issue's navigation model and confirm the command has one `always` group holding `navigation-attempted`, three exclusive branches, and no branch named `always`.

**Acceptance Scenarios**:

1. **Given** a command with `--[always]--> [a { id }]` and branches `--[x]--> [b { id }]` and `--[default]--> [c { id }]`, **When** the model is read, **Then** the command records `a` with each of its branches and has exactly two branches.
2. **Given** the same command written with `-[always]-> [a { id }]`, **When** the model is read, **Then** the result is the same as with the long form.
3. **Given** the `always` edge written after the other branches instead of before them, **When** the model is read, **Then** the result is the same.

---

### User Story 2 - Get clear errors for misuse (Priority: P1)

A modeler who misuses `always` gets an error that names the problem and the line, instead of a silent wrong model.

**Why this priority**: `always` changes the meaning of an existing word; a model that used `always` as an ordinary guard name must fail loudly rather than change meaning quietly.

**Independent Test**: Parse each misuse below and confirm an error on the stated line.

**Acceptance Scenarios**:

1. **Given** a command with two `always` edges, **When** it is parsed, **Then** parsing fails on the second edge's line, saying a command has at most one `always` edge.
2. **Given** a command whose only edge is `--[always]--> [...]`, **When** it is parsed, **Then** parsing fails on the command's line, saying `always` events accompany an outcome and the command needs at least one branch.
3. **Given** `--[always]--> reject CODE`, **When** it is parsed, **Then** parsing fails, saying an `always` edge records events and cannot refuse.
4. **Given** `--[always]-->` inside a policy, **When** it is parsed, **Then** parsing fails, saying `always` applies to commands.
5. **Given** a guard that combines `always` with other conditions, such as `--[always, x > 1]-->`, **When** it is parsed, **Then** parsing fails, saying `always` stands alone.

---

### User Story 3 - Checks treat `always` events as recorded (Priority: P2)

Every check that reasons about what a command records counts the `always` events as recorded by that command, so a model using `always` gets the same findings as the same model with the event repeated in every recording branch.

**Why this priority**: Without this, `always` events would look unrecorded and produce false findings, such as an event that nothing records.

**Independent Test**: Check the navigation model and its equivalent with the event repeated in each recording branch, and compare findings.

**Acceptance Scenarios**:

1. **Given** a read model that folds `navigation-attempted`, **When** the model is checked, **Then** no finding says the event is not recorded or that its fields are unsupplied when the `always` edge supplies them.
2. **Given** an `always` event carrying a field nothing supplies, **When** the model is checked, **Then** `unsourced-event-field` reports it on the `always` edge's line.
3. **Given** a command whose every branch refuses with `reject CODE` and an `always` edge, **When** the model is checked, **Then** a finding says the `always` events are never recorded, because a refusal records nothing.
4. **Given** a command with an `always` edge and no `--[default]-->` branch, **When** the model is checked, **Then** `missing-default` reports as it does today; `always` is not a default.
5. **Given** a happy path with one event plus one `always` event, **When** the model is checked, **Then** `many-events` does not count the `always` event.

---

### User Story 4 - See `always` events on the board, diagrams and in editors (Priority: P2)

A reader of the board sees the `always` events hanging under the command like other recorded events, marked `always`.
Diagrams that list what a command records include them.
The playground, the modeling app and the docs site color `always` the way they color `default`.

**Why this priority**: The model must draw only what it states, and readers must be able to see the new statement.

**Independent Test**: Render the navigation model on the board and confirm `navigation-attempted` appears once under the command, marked `always`; open it in the playground and confirm `always` is colored as a guard keyword.

**Acceptance Scenarios**:

1. **Given** the navigation model, **When** the board is drawn, **Then** `navigation-attempted` hangs under `navigateTo` once, labeled `always`, and no branch is labeled `if always`.
2. **Given** the same model, **When** a diagram lists the events a command records, **Then** `navigation-attempted` is included.
3. **Given** the playground, the modeling app or the docs site, **When** `--[always]-->` or `-[always]->` is shown, **Then** `always` is colored like `default`.

---

### User Story 5 - Read about `always` in the docs (Priority: P3)

`docs/LANGUAGE.md` documents `always`: what it means, the one-edge limit, the refusal rule, the short form, and that `always` is a reserved guard word.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Read the section and run its examples through the docs examples check.

**Acceptance Scenarios**:

1. **Given** the language reference, **When** a reader looks up guards, **Then** `always` is explained beside `default` with a working example that parses and checks with no errors.

---

### Edge Cases

- An `always` event that is also recorded by one of the branches: allowed, and the event counts as recorded once per outcome; no new finding.
- A scenario under a command whose `then [...]` omits the `always` events: allowed; scenarios state what the author chose to show, and no new finding is added.
- A model written before this change that used `always` as a guard name: it now parses with `always` meaning every outcome, with no warning; if it hits a misuse above, it fails with the stated error.
- An `always` edge with an empty event list, `--[always]--> []`: parsing fails, saying an `always` edge needs at least one event.

## Clarifications

### Session 2026-12-14

- Q: Should `always` also work inside policies, or only on commands? → A: Commands only; `always` in a policy is a parse error saying it applies to commands.
- Q: What happens to existing models that already use `always` as an ordinary guard name? → A: The meaning changes; release as 1.9.0 with the change called out at the top of the release notes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept `--[always]--> [events]` and `-[always]-> [events]` on a command, at any position among its edges, and MUST record those events as accompanying whichever non-refusing branch runs.
- **FR-002**: An `always` edge MUST NOT count as a branch or a guard for any purpose, including the count of branches, branch order, and `--[default]-->` rules.
- **FR-003**: Parsing MUST fail, naming the line, for: a second `always` edge on one command; a command whose only edge is `always`; an `always` edge that refuses; an `always` edge with no events; `always` combined with other conditions in one guard; and `always` in a policy.
- **FR-004**: When the branch that runs refuses with `reject CODE`, nothing MUST be recorded, including the `always` events, and the docs MUST say so.
- **FR-005**: Every check that reads what a command records MUST count the `always` events as recorded by that command, with the `always` edge's line for findings about them.
- **FR-006**: The checks MUST report a command whose branches all refuse while it has an `always` edge, because its `always` events can never be recorded.
- **FR-007**: `many-events` MUST NOT count `always` events toward the happy path, and `missing-default` MUST behave as it does today.
- **FR-008**: The board MUST hang `always` events under their command once, marked `always`; every diagram and command-line output that lists a command's recorded events MUST include them.
- **FR-009**: The playground highlighter, the modeling app editor and the docs site grammar MUST color `always` in a guard the way they color `default`.
- **FR-010**: `docs/LANGUAGE.md` MUST document `always`, its limits, the refusal rule and the short form, with an example that passes the docs examples check.
- **FR-011**: The release that ships `always` MUST be version 1.9.0, and its release notes MUST open by stating that a guard named `always` now means every outcome.

### Key Entities

- **Always group**: the events a command records with every non-refusing outcome; at most one per command, with its source line.
- **Branch**: unchanged; a guard (or `default`) with events or a refusal; exclusive with the command's other branches.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's navigation model parses with one `always` group and three branches, and checks with no findings that its same model with the event repeated in each branch would not also produce.
- **SC-002**: Each of the six misuses in FR-003 produces a parse error on the expected line.
- **SC-003**: The board for the navigation model shows `navigation-attempted` exactly once, marked `always`.
- **SC-004**: All existing tests and examples still pass, and parse and check times stay within the project's performance budget for the changed functions.

## Assumptions

- Policies keep their current guards; see Clarifications for `always` in a policy.
- Scenarios are not required to list `always` events, and no new scenario check is added.
- Placing the `always` edge anywhere among the edges is allowed because it is not a branch; the docs show it first, as the issue does.
- The command-line `commands` output, which lists the events a command records, includes `always` events with no separate marker.
- #35 (short guard arrows) and #39 (predefined events) are already in the language; the event contract from #39 treats `always` events like any recorded event.
