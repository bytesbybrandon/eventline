# Feature Specification: Give a service a team that the diagrams, outputs and completion use

**Feature Directory**: `specs/011-service-team`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #91 (https://github.com/bytesbybrandon/eventline/issues/91): a service's attributes have no meaning, so even `team: payments` has no effect; give a service one attribute with a meaning, `team`, the team that owns it, and show it in the diagrams, the command-line outputs and the `service` completion template."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See who owns a service in the diagrams (Priority: P1)

A modeler declares `service Billing { team: payments }` and opens the context, containers or dataflow diagram.
The Billing box shows the team under its name, the way an actor's box shows its `auth`.

**Why this priority**: the diagrams are where a reader asks "who do I talk to about this component", and today the declared team is silently dropped.

**Independent Test**: Draw the context, containers and dataflow diagrams for a model with one service that has a team and one that has none.

**Acceptance Scenarios**:

1. **Given** `service Billing { team: payments }` that issues a command, **When** the context, containers or dataflow diagram is drawn, **Then** the Billing box shows `team payments` under its name.
2. **Given** `service Mailer` with no team, **When** the same diagrams are drawn, **Then** the Mailer box shows `service` under its name, as today.
3. **Given** `service Billing { team: payments }` that issues a command and is also the worker of a policy that runs `every 1 days`, **When** the containers or dataflow diagram is drawn, **Then** Billing is one box showing `team payments, runs every 1 days`.
4. **Given** the same service with no team, **When** the containers or dataflow diagram is drawn, **Then** Billing is one box showing `service, runs every 1 days`.

---

### User Story 2 - See the team in the command-line outputs (Priority: P1)

An agent runs `eventline-axi actors` or `eventline-axi parse` on the same model and reads each service's team.

**Why this priority**: agents read the outputs, not the pictures; the team must be there too.

**Independent Test**: Run `actors` and `parse` in TOON, text and JSON on a model with services with and without a team.

**Acceptance Scenarios**:

1. **Given** services with and without a team, **When** `actors` runs, **Then** each service row shows its team in the `team` column, a service with no team shows a blank team, and `team` is not repeated in `attributes`.
2. **Given** the same model, **When** `parse` runs, **Then** the services table has columns `name, team, attributes` and shows each service's team.
3. **Given** actors only, **When** `actors` runs, **Then** each actor row has a blank team.

---

### User Story 3 - Get a team in the service template (Priority: P2)

A modeler types `serv` in the app editor and picks `service` from the completion list.
The editor inserts `service  { team: name }` with the caret on the service name, the way `actor` inserts `actor  { auth: session }`.

**Why this priority**: the template teaches the one attribute that now has a meaning.

**Independent Test**: Ask the completion for `serv` and apply the `service` item.

**Acceptance Scenarios**:

1. **Given** the app editor, **When** `service` is completed, **Then** the inserted text is the template of FR-006 and the caret sits where the name goes.

---

### Edge Cases

- A service with no `{ ... }` block behaves as today in every diagram and output.
- A service written as `{ team }` with no value, or `{ team: }` with an empty value, counts as having no team: the diagrams show `service`, or `service, runs <schedule>` when it is a scheduled policy worker; the `team` cell is blank; and `team` does not appear in `attributes`.
- A service with `team` and other attributes: the other attributes stay free text that nothing reads, and still list in `attributes`.
- An undeclared command issuer keeps its `not declared` line; it has no team.

## Clarifications

### Session 2026-12-14

- Q: How do the outputs show the team? → A: A separate `team` column, in `actors` after `scope` and in `parse` services after `name`; `team` leaves the `attributes` cell.
- Q: What do the diagrams show for a service with no team? → A: `service`, as today.
- Q: How is the team worded under the name? → A: `team payments`, matching an actor's `auth session`.
- Q: Do the board and deployment views show the team? → A: No; both stay as today.
- Q: Is `team` checked? → A: No check; a bare `{ team }` counts as no team.
- Q: What does a service that is also a scheduled policy worker show? → A: The team, then the schedule.
- Q: What is the completion template? → A: `service  { team: name }`, caret after `service `.
- Q: A service that both issues commands and is a scheduled policy worker is drawn twice in containers today and without its schedule in dataflow; what should it be? → A: One box in both, showing `team payments, runs every 1 days`, or `service, runs every 1 days` without a team.
- Q: Since `team` leaves `attributes`, is the change still minor? → A: Yes; the release note says plainly that `team` moved from `attributes` to the `team` column.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The context, containers and dataflow diagrams MUST show `team <team>` under a service's name when the service declares a team. In containers and dataflow, a declared service that is also a scheduled policy worker MUST show `team <team>, runs <schedule>`, with the schedule as the policy writes it (`runs every 1 days`).
- **FR-002**: A service with no team MUST show `service` under its name in those diagrams, or `service, runs <schedule>` when it is a scheduled policy worker in containers or dataflow.
- **FR-003**: The board (event model), deployment and context map views MUST stay as today.
- **FR-011**: In containers and dataflow, a declared service that issues commands and is also a policy worker MUST be one box, carrying both its command arrows and its worker arrows. This fixes today's second `service:<name>` box in containers and the missing schedule in dataflow. A policy worker that is not a declared service keeps today's box and line (`runs <schedule>` or `async worker` in containers; `process, <schedule>` or `process, async` in dataflow).
- **FR-004**: `actors` MUST have the columns `kind, name, auth, tier, mfa, scope, team, attributes` in TOON, text and JSON. A service shows its team in `team`; an actor and a service with no team leave it blank (an empty string in JSON). `team` MUST NOT appear in the `attributes` cell, which keeps the other attributes in declaration order.
- **FR-005**: The `parse` services table MUST have the columns `name, team, attributes`, with `team` and `attributes` filled as in FR-004. `parse -f json` keeps the parsed model as today.
- **FR-006**: Completing `service` in the app editor MUST insert `service ` with the caret on the name, followed by ` { team: name }`, like the `actor` template: the insert is `service  { team: name }` with the caret at offset 8.
- **FR-007**: `team` MUST NOT be checked: any value is accepted as written, and a bare `{ team }` or an empty `{ team: }` counts as no team everywhere. No rule is added. Every other service attribute stays free text that nothing reads.
- **FR-008**: The docs MUST change in exactly these places, one sentence per line with no em dashes:
  - `docs/ACTORS.md` line 40: "service attributes have no defined meaning: write whatever helps a reader, such as the owning team" becomes a sentence that defines `team` as the team that owns the service, with other attributes free text that nothing reads.
  - `docs/ACTORS.md` after the actor attributes table: a **Service attributes** table with one row, `team` | any name | The team that owns the service.
  - `docs/ACTORS.md` line 81 ("It appears as a service in the context, containers and dataflow diagrams.") says the box shows `team <team>`, or `service` without one.
  - `docs/ACTORS.md` line 83 ("with the kind `service` and its attributes") says it is listed with its team and its other attributes.
  - `EVENTLINE-AXI.md` line 135: the service row example becomes: a service leaves `auth`, `tier`, `mfa` and `scope` blank, shows its team in `team`, and its other attributes in `attributes`, as `critical: true`.
  - `EVENTLINE-AXI.md` line 136: the `parse` services table has `name`, `team` and `attributes`.
- **FR-009**: A service without `team` MUST behave as today in every diagram, output and check, apart from a blank team cell where a column is added.
- **FR-010**: The change ships as a minor version, set at merge, with a release note in the PR body that says: `actors` gains a `team` column; `parse` services gain a `team` column; and `actors -f json` and `parse` no longer carry `team` inside `attributes`, because it moved to the `team` column.

### Key Entities

- **Service**: `{ name, attributes, line }` from `service Name { key: value, ... }`, already in the parsed model; `team` is read from `attributes.team`, so the parsed model does not change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a model with `service Billing { team: payments }` and `service Mailer`, where each issues one command and Billing is also the worker of a policy that runs `every 1 days`: the context diagram shows `team payments` on Billing and `service` on Mailer; the containers and dataflow diagrams each show one Billing box with `team payments, runs every 1 days` and one Mailer box with `service`.
- **SC-002**: For the same model, `actors` and `parse` show `payments` for Billing and a blank team for Mailer in every output format.
- **SC-003**: Completing `service` in the app editor inserts the FR-006 template with the caret on the name.
- **SC-004**: All existing tests pass, and `node scripts/build-site.js` leaves the site tests passing. The only existing assertions that change are in `test/cli-commands.test.js` (the `actors` rows at lines 64 to 70, the TOON header and Billing row at lines 73 and 74, the `attributes` read at line 81, and the `parse` services table at line 113) and the service snippet in `test/app-complete.test.js` line 66. New tests in `test/diagram.test.js` cover SC-001 in context, containers and dataflow, a bare and an empty `team`, and a scheduled service without a team. No guarantee golden or example declares a service today, so no golden changes.

## Assumptions

- "The editors" means the one completion source, `site/app/complete.js`, used by the app editor; the home page playground has no completion.
- Actor attributes are not checked today, and `team` follows the same rule.
- Service `kind` (#92) is out of scope.
