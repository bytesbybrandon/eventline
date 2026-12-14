# Feature Specification: Define a service kind and check its values

**Feature Directory**: `specs/014-service-kind`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #92 (https://github.com/bytesbybrandon/eventline/issues/92): the editor's `service` template used to insert `{ kind: internal }`, but nothing reads `kind`. Add `kind` as a defined service attribute with a fixed set of values, checked and shown: validate it with a finding that names the allowed values, show it beside `team` in the diagrams and the command-line outputs that list services, offer the values in completion after `kind:`, and document it in `docs/ACTORS.md` and `docs/LANGUAGE.md`. Decide which reading `kind` takes and its values, whether a policy worker drawn as a service picks up its kind, and whether `kind` belongs in the completion template beside `team`."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get told when a service kind is not one of the allowed values (Priority: P1)

A modeler writes `service Billing { kind: api }` and later mistypes another as `service Mailer { kind: wroker }`.
`eventline-axi check` reports the mistyped one and names the allowed values, the way it reports an unknown `@trigger` type.

**Why this priority**: a fixed set of values is only worth having if a wrong value is caught; without the check `kind` stays the free text the issue says nothing reads.

**Independent Test**: Run `check` on a model with one service of each allowed kind, one with an unknown kind, and one with no kind.

**Acceptance Scenarios**:

1. **Given** a service whose `kind` is one of the allowed values, **When** `check` runs, **Then** it reports nothing about that service's kind.
2. **Given** a service whose `kind` is not one of the allowed values, **When** `check` runs, **Then** it reports one `service-kind` finding on the service's line that names the service, quotes the value, and lists every allowed value.
3. **Given** a service with no `kind`, **When** `check` runs, **Then** it reports nothing about that service's kind.
4. **Given** a service written `{ kind }` or `{ kind: }`, **When** `check` runs, **Then** it behaves as FR-003 decides.

---

### User Story 2 - See a service's kind in the diagrams (Priority: P1)

A modeler declares `service Billing { kind: api, team: payments }` and opens the context, containers or dataflow diagram.
The Billing box shows its kind beside its team under its name.

**Why this priority**: the reader of a containers diagram asks what sort of component each box is; today the declared kind is dropped.

**Independent Test**: Draw the context, containers and dataflow diagrams for a model with services that have a kind and a team, a kind and no team, a team and no kind, and neither.

**Acceptance Scenarios**:

1. **Given** `service Billing { kind: api, team: payments }` that issues a command, **When** the context, containers or dataflow diagram is drawn, **Then** the Billing box shows the line FR-004 defines for a kind and a team.
2. **Given** `service Mailer { kind: worker }` with no team that issues a command, **When** the same diagrams are drawn, **Then** the Mailer box shows the line FR-004 defines for a kind and no team.
3. **Given** a service with no kind, **When** the same diagrams are drawn, **Then** its box shows `team <team>` or `service`, as today.
4. **Given** `service Billing { kind: api, team: payments }` that issues a command and is also the worker of a policy that runs `every 1 days`, **When** the containers or dataflow diagram is drawn, **Then** Billing is one box whose line is decided by FR-006.

---

### User Story 3 - Read the kind in the command-line outputs (Priority: P1)

An agent runs `eventline-axi actors` or `eventline-axi parse` on the same model and reads each service's kind.

**Why this priority**: agents read the outputs, not the pictures.

**Independent Test**: Run `actors` and `parse` in TOON, text and JSON on a model with services with and without a kind.

**Acceptance Scenarios**:

1. **Given** services with and without a kind, **When** `actors` runs, **Then** each service row shows its kind in the column FR-007 names, a service with no kind and every actor leave it blank, and `kind` is not repeated in `attributes`.
2. **Given** the same model, **When** `parse` runs, **Then** the services table shows each service's kind in the column FR-008 names, and `kind` is not repeated in `attributes`.

---

### User Story 4 - Get the allowed values while typing (Priority: P2)

A modeler types `service Billing { kind: ` in the app editor and asks for completion.
The editor offers the allowed values.

**Why this priority**: the values are a fixed list the modeler should not have to look up.

**Independent Test**: Ask the completion source for suggestions with the caret after `kind: ` inside a service's braces, and after `kind: a`.

**Acceptance Scenarios**:

1. **Given** the caret right after `kind: ` inside `service Name { ... }`, **When** completion is forced, **Then** every allowed value is offered, in alphabetical order.
2. **Given** the caret after `kind: a` inside a service's braces, **When** completion runs, **Then** only the allowed values that start with `a` are offered.
3. **Given** `kind: ` inside an `actor` declaration or anywhere outside a service's braces, **When** completion runs, **Then** no kind values are offered and completion behaves as today.
4. **Given** the app editor, **When** `service` is completed, **Then** the inserted template is the one FR-010 decides.

---

### Edge Cases

- A service with no `{ ... }` block behaves as today in every check, diagram and output.
- A service with a kind outside the allowed values still gets its `service-kind` finding; whether the diagrams and outputs still show that value is decided by FR-005.
- A value written in another case, such as `kind: API`, is decided by FR-003.
- A bare `{ kind }` is parsed as `kind: true`, and an empty `{ kind: }` as an empty string; both are decided by FR-003.
- Existing models carry `kind: internal`, which the old completion template inserted; the four tests that use it (`test/service.test.js` line 10, `test/docs-site.test.js` lines 173 and 177, `test/playground.test.js` line 84) only parse or match the declaration line and run no check, so they do not change. Whether `internal` gets a finding is decided by FR-002 and FR-003.
- An undeclared command issuer keeps its `not declared` line; it has no kind.
- A policy worker that is not a declared service keeps today's box and line.
- `team` keeps its own column and its own place in the line; a service with a team and other attributes keeps those other attributes as free text in `attributes`.

## Clarifications

_To be recorded in a session after the owner answers the open questions._

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `kind` MUST be a defined service attribute meaning [NEEDS CLARIFICATION: which reading `kind` takes: the sort of component (such as `api` or `worker`), or whether the service is internal or external, which would change the rule in `docs/ACTORS.md` line 45 that "A `service` is always internal"].
- **FR-002**: The allowed values of `kind` MUST be exactly [NEEDS CLARIFICATION: the fixed list of values].
- **FR-003**: A service whose `kind` is not an allowed value MUST get one finding with the id `service-kind`, on the service's declaration line, that names the service, quotes the value as written, and lists every allowed value, modeled on `trigger-type` in `lib/rules/core.js`. A service with no `kind` gets no finding. [NEEDS CLARIFICATION: the finding's severity, whether a bare `{ kind }` or an empty `{ kind: }` counts as no kind (the `team` precedent) or as an invalid value, and whether matching ignores case].
- **FR-004**: The context, containers and dataflow diagrams MUST show a service's kind on the line under its name, beside its team. [NEEDS CLARIFICATION: the wording of the line for a kind with a team, a kind with no team, and whether the board (event model), deployment and context map views also show it, and whether a kind changes a box's shape].
- **FR-005**: A service with no kind MUST show exactly today's line, `team <team>` or `service`. [NEEDS CLARIFICATION: whether a kind that failed FR-003 is still shown in the diagrams and outputs as written, or treated as no kind].
- **FR-006**: In containers and dataflow, a declared service that is also a policy worker stays one box, as `specs/011-service-team` made it. [NEEDS CLARIFICATION: whether that box's line shows the service's kind as well as its team and schedule, and whether a kind that disagrees with what the service does, such as `kind: api` on a scheduled worker, gets a finding].
- **FR-007**: `actors` MUST show a service's kind in its own column, in TOON, text and JSON, blank (an empty string in JSON) for an actor and for a service with no kind. `kind` MUST NOT appear in the `attributes` cell. [NEEDS CLARIFICATION: the column name and place, since `actors` already has a `kind` column that holds `actor` or `service`].
- **FR-008**: The `parse` services table MUST show each service's kind in its own column, filled as in FR-007, and `kind` MUST NOT appear in its `attributes` cell. The column name and place follow the FR-007 answer. `parse -f json` keeps the parsed model as today.
- **FR-009**: The completion source `site/app/complete.js` MUST offer the allowed values when the caret is in the value after `kind:` inside a `service` declaration's braces, filtered by the typed prefix and in alphabetical order, and MUST behave as today everywhere else.
- **FR-010**: Completing `service` MUST insert [NEEDS CLARIFICATION: whether the template stays `service  { team: name }` or gains `kind`, and with which placeholder value], with the caret on the service name.
- **FR-011**: The rule MUST be added to `lib/rules/catalogue.js` and `docs/RULES.md` regenerated with `node scripts/build-rules-doc.js`.
- **FR-012**: The docs MUST change in exactly these places, one sentence per line with no em dashes:
  - `docs/ACTORS.md` service attributes table (lines 29 to 33): a `kind` row with its values and meaning.
  - `docs/ACTORS.md` lines 45 to 48: the sentences about what a service is and which attributes mean something add `kind`, and follow the FR-001 answer on "A `service` is always internal".
  - `docs/ACTORS.md` examples (lines 59 and 69) and the "Declaring a service has four effects" list (lines 86 to 91): show a kind, add the check, and say what the box line and the `actors` and `parse` outputs show.
  - `docs/LANGUAGE.md` line 271: the services sentence mentions `kind` and links to its values in `docs/ACTORS.md`.
  - `EVENTLINE-AXI.md` lines 24 and 133 to 136: the `actors` column list (line 24 is missing `team` today and gets both) and the `parse` services columns.
- **FR-013**: A service without `kind` MUST behave as today in every diagram, output and check, apart from a blank kind cell where a column is added.
- **FR-014**: The change ships as a minor version, set at merge, with a release note in the PR body that says: a new `service-kind` check; `actors` and the `parse` services table gain a kind column; and `actors -f json` and `parse` no longer carry `kind` inside `attributes`, because it moved to its own column.

### Key Entities

- **Service**: `{ name, attributes, line }` from `service Name { key: value, ... }`, already in the parsed model; `kind` is read from `attributes.kind`, so the parser and the parsed model do not change.
- **Allowed service kinds**: one constant list, used by the check, the finding text, the catalogue, the docs and the completion.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a model with `service Billing { kind: api, team: payments }`, `service Mailer { kind: worker }`, `service Ledger { team: finance }` and `service Typo { kind: wroker }`, where each issues one command and Billing is also the worker of a policy that runs `every 1 days`: `check` reports exactly one `service-kind` finding, on Typo, naming every allowed value.
- **SC-002**: For the same model, the context, containers and dataflow diagrams show the FR-004 line on Billing and Mailer, `team finance` on Ledger, and one Billing box in containers and dataflow with the FR-006 line.
- **SC-003**: For the same model, `actors` and `parse` show `api` for Billing, `worker` for Mailer and a blank kind for Ledger in every output format, and no `attributes` cell contains `kind`.
- **SC-004**: Completion after `kind: ` inside a service offers every allowed value, and after `kind: ` inside an actor offers none of them.
- **SC-005**: All existing tests pass and `node scripts/build-site.js` leaves the site tests passing. The existing assertions that change are the `actors` and `parse` column and row checks in `test/cli-commands.test.js`, and the `service` snippet in `test/app-complete.test.js` if FR-010 changes the template. New tests cover SC-001 in the rule tests, SC-002 in `test/diagram.test.js`, SC-003 in `test/cli-commands.test.js`, and SC-004 in `test/app-complete.test.js`. No guarantee golden or example declares a service kind, so no golden changes.
- **SC-006**: `suggest` in `site/app/complete.js` is a P0 function; `node scripts/bench.js` runs before and after the change and both tables go in the PR.

## Assumptions

- "Completion" means the one completion source, `site/app/complete.js`, used by the app editor; the home page playground has no completion.
- `suggest` offers no attribute values today, so FR-009 is a new branch in a P0 function already over its complexity target (CC 9 against 8); the plan must keep it within the P0 budget or move the new branch into its own function.
- The check is a model rule, not a parse error, so a model with an unknown kind still parses and draws.
- No other actor or service attribute becomes checked.
