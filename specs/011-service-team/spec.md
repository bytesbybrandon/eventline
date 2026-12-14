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

1. **Given** `service Billing { team: payments }` that issues a command, **When** the context, containers or dataflow diagram is drawn, **Then** the Billing box shows the team under its name [NEEDS CLARIFICATION: Q3, the wording of that line].
2. **Given** `service Mailer` with no team, **When** the same diagrams are drawn, **Then** the Mailer box shows [NEEDS CLARIFICATION: Q2, `service` as today or nothing].
3. **Given** a service with a team that is also a scheduled policy worker, **When** the containers or dataflow diagram is drawn, **Then** the box shows [NEEDS CLARIFICATION: Q6, team, schedule, or both].

---

### User Story 2 - See the team in the command-line outputs (Priority: P1)

An agent runs `eventline-axi actors` or `eventline-axi parse` on the same model and reads each service's team.

**Why this priority**: agents read the outputs, not the pictures; the team must be there too.

**Independent Test**: Run `actors` and `parse` in TOON, text and JSON on a model with services with and without a team.

**Acceptance Scenarios**:

1. **Given** services with and without a team, **When** `actors` runs, **Then** each service row shows its team, and a service with no team shows a blank team.
2. **Given** the same model, **When** `parse` runs, **Then** the services table shows each service's team.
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
- A service written as `{ team }` with no value: [NEEDS CLARIFICATION: Q5].
- A service with `team` and other attributes: the other attributes stay free text that nothing reads, and still list in `attributes`.
- An undeclared command issuer keeps its `not declared` line; it has no team.

## Clarifications

### Session 2026-12-14

Open questions are listed in this section once answered.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The context, containers and dataflow diagrams MUST show a service's team under its name when the service declares one. [NEEDS CLARIFICATION: Q3, the line's wording.]
- **FR-002**: A service with no team MUST show [NEEDS CLARIFICATION: Q2] under its name in those diagrams.
- **FR-003**: The board (event model) and deployment views MUST [NEEDS CLARIFICATION: Q4, show the team or stay as today].
- **FR-004**: `actors` MUST show each service's team, in TOON, text and JSON. [NEEDS CLARIFICATION: Q1, a `team` column and whether `team` then leaves `attributes`.]
- **FR-005**: `parse` MUST show each service's team in its services table. [NEEDS CLARIFICATION: Q1, same choice as FR-004.]
- **FR-006**: Completing `service` in the app editor MUST insert `service ` with the caret on the name, followed by ` { team: name }`, like the `actor` template. [NEEDS CLARIFICATION: Q7, placeholder text.]
- **FR-007**: `team` MUST be [NEEDS CLARIFICATION: Q5, free text with no check, or checked]. Every other service attribute stays free text that nothing reads.
- **FR-008**: `docs/ACTORS.md` MUST replace "service attributes have no defined meaning" with a definition of `team`, list `team` beside the actor attributes table, and say where the team shows. `EVENTLINE-AXI.md` MUST show any changed `actors` and `parse` columns. Docs stay one sentence per line with no em dashes.
- **FR-009**: A service without `team` MUST behave as today in every diagram, output and check, apart from a blank team cell where a column is added.
- **FR-010**: Any change to `actors -f json` or `parse` only adds fields, so it ships as a minor version with a release note in the PR body; the version is set at merge.

### Key Entities

- **Service**: `{ name, attributes, line }` from `service Name { key: value, ... }`, already in the parsed model; `team` is read from `attributes.team`, so the parsed model does not change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a model with `service Billing { team: payments }` and `service Mailer`, the context, containers and dataflow diagrams show `payments` on Billing and today's line on Mailer.
- **SC-002**: For the same model, `actors` and `parse` show `payments` for Billing and a blank team for Mailer in every output format.
- **SC-003**: Completing `service` in the app editor inserts the FR-006 template with the caret on the name.
- **SC-004**: All existing tests pass. The only expected changes are the `actors` and `parse` tests in `test/cli-commands.test.js`, the service snippet test in `test/app-complete.test.js`, the diagram tests that assert a service's line, and any golden that records a service box or an `actors` row, each named in the PR.

## Assumptions

- "The editors" means the one completion source, `site/app/complete.js`, used by the app editor; the home page playground has no completion.
- Actor attributes are not checked today, so `team` follows the same rule unless Q5 decides otherwise.
- Service `kind` (#92) is out of scope.

## Open Questions

Each question lists options with the recommendation first.

**Q1. How do the outputs show the team?**
- A (recommended): `team` gets its own column, in `actors` after `scope` (`kind, name, auth, tier, mfa, scope, team, attributes`) and in `parse` services (`name, team, attributes`), and `team` leaves the `attributes` cell so it is not shown twice.
- B: its own column, and it also stays in `attributes`, so `attributes` remains the full declared list.
- C: no new column; `team` stays only inside `attributes`.

**Q2. What do the diagrams show for a service with no team?**
- A (recommended): `service`, as today, like an actor with no `auth` shows `actor`.
- B: nothing under the name.

**Q3. How is the team worded under the name?**
- A (recommended): `team payments`, matching an actor's `auth session`.
- B: `payments` alone.
- C: `service, team payments`, keeping the kind visible.

**Q4. Do the board and deployment views show the team?**
- A (recommended): neither. The board does not show an actor's `auth` either, and the deployment view does not draw services at all today (a worker there is always `async worker`).
- B: the board shows the team on a service's actor card; deployment stays as today.
- C: both, which in deployment also means teaching it to recognise services.

**Q5. Is `team` checked?**
- A (recommended): no check; any value is accepted, like an actor's `auth`. A bare `{ team }` has no team name, so it is treated as no team.
- B: no check, and a bare `{ team }` shows as `team true` like any bare attribute.
- C: a new warn-level rule for a bare or empty `team`.

**Q6. What does a service that is also a scheduled policy worker show in the containers and dataflow diagrams?**
- A (recommended): both, team then schedule (`team payments, runs <schedule>` in containers; `team payments, process, <schedule>` in dataflow).
- B: the schedule, as today; the team shows only when there is no schedule.
- C: the team only.

**Q7. What is the completion template's placeholder?**
- A (recommended): `service  { team: name }`, the issue's text, caret after `service `.
- B: `service  { team: team-name }`, matching the `event-name` and `worker-name` placeholders in other templates.
