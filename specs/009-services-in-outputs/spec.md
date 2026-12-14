# Feature Specification: List declared services in the actors and parse outputs and the model summary

**Feature Directory**: `specs/009-services-in-outputs`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #93 (https://github.com/bytesbybrandon/eventline/issues/93): the `actors` command, the `parse` output and the model summary count and list actors and leave declared services out; list declared services in all three, with their attributes."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See services in the actors listing (Priority: P1)

A modeler or agent runs `eventline-axi actors` on a model that declares `service Billing { team: payments }`.
The output lists Billing as a service with its attributes, beside the actors.

**Why this priority**: `actors` answers "who issues commands here", and services issue commands.

**Independent Test**: Run `actors` in TOON, text and JSON on a model with one actor and one service.

**Acceptance Scenarios**:

1. **Given** a model with actors and services, **When** `actors` runs, **Then** every row has a `kind`, and every service appears with its attributes, after the actors, in declaration order.
2. **Given** a model with services and no actors, **When** `actors` runs, **Then** the services appear and the command succeeds.
3. **Given** a model with no services, **When** `actors` runs, **Then** the rows are today's rows with `kind: actor` and a blank `attributes`.

---

### User Story 2 - See services in the parse output and summary (Priority: P1)

`eventline-axi parse` prints a count of services and a services table when the model declares any.

**Why this priority**: the summary is the first thing an agent reads; a model of services and no actors must not look empty.

**Independent Test**: Run `parse` on a model with services and no actors.

**Acceptance Scenarios**:

1. **Given** a model with two services, **When** `parse` runs, **Then** the counts include `services: 2` and a services table lists them with their attributes.
2. **Given** a model with no services, **When** `parse` runs, **Then** the counts show `services: 0` and no services table appears.
3. **Given** `parse -f json`, **When** it runs, **Then** the services are in the JSON, as today.

---

### Edge Cases

- A service with no `{ ... }` block lists with blank attributes.
- A service attribute written without a value (`{ critical }`) lists as `true`.
- Two services with different attribute keys.

## Clarifications

### Session 2026-12-14

- Q: Do services join the actors table with a kind column, or get their own section? → A: One table with a `kind` column; JSON stays a list.
- Q: Is a `services: N` count enough when a model has services and no actors? → A: Yes, no extra wording.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `actors` MUST list actors and services in one table with columns `kind, name, auth, tier, mfa, scope, attributes`, in TOON, text and JSON. `kind` is `actor` or `service`. Actors come first, then services, each in declaration order. A service leaves `auth`, `tier`, `mfa` and `scope` blank and shows its attributes in `attributes`; an actor leaves `attributes` blank. JSON stays a list of row objects.
- **FR-002**: `parse` MUST print a `services` table, listed after actors, when the model declares any, with each service's name and attributes.
- **FR-003**: The model summary counts MUST include `services`, right after `actors`. A model with services and no actors needs no other wording: the counts and the services table say it.
- **FR-004**: Service attributes MUST be shown as written, since a service's attributes are free-form; `team` gets its own column later, in #91.
- **FR-005**: `EVENTLINE-AXI.md` MUST describe the new output, and the docs MUST stay one sentence per line with no em dashes.

### Key Entities

- **Service**: `{ name, attributes, line }` from `service Name { key: value, ... }`, already in the parsed model and in `parse -f json`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the test model, `actors` and `parse` show every declared service with its attributes in every output format.
- **SC-002**: For a model with no services, `actors` differs from today only by the `kind` and `attributes` columns, and `parse` only by the `services: 0` count.
- **SC-003**: All existing tests pass, with only the `actors` row, count-line and golden changes this feature causes.

## Assumptions

- "The model summary" is the counts block that `parse` prints (`lib/summary.js`).
- Attributes are shown as `key: value` pairs joined by `, `.
