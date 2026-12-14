# Feature Specification: Define a service kind and check its values

**Feature Directory**: `specs/014-service-kind`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #92 (https://github.com/bytesbybrandon/eventline/issues/92): the editor's `service` template used to insert `{ kind: internal }`, but nothing reads `kind`. Add `kind` as a defined service attribute with a fixed set of values, checked and shown: validate it with a finding that names the allowed values, show it beside `team` in the diagrams and the command-line outputs that list services, offer the values in completion after `kind:`, and document it in `docs/ACTORS.md` and `docs/LANGUAGE.md`. Decide which reading `kind` takes and its values, whether a policy worker drawn as a service picks up its kind, and whether `kind` belongs in the completion template beside `team`."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get told when a service kind is not one of the allowed values (Priority: P1)

A modeler writes `service Billing { kind: api }` and later mistypes another as `service Mailer { kind: wroker }`.
`eventline-axi validate` warns about the mistyped one and names the allowed values, the way it warns about an unknown `@trigger` type.

**Why this priority**: a fixed set of values is only worth having if a wrong value is caught; without the check `kind` stays the free text the issue says nothing reads.

**Independent Test**: Run `validate` on a model with one service of each allowed kind, one with an unknown kind, one with `kind: internal`, one with `kind: API`, one with a bare and one with an empty `kind`, and one with no kind.

**Acceptance Scenarios**:

1. **Given** a service whose `kind` is `api`, `worker`, `scheduler` or `gateway`, **When** `validate` runs, **Then** it reports nothing about that service's kind.
2. **Given** a service whose `kind` is any other non-empty value, including `internal` and `API`, **When** `validate` runs, **Then** it reports one `service-kind` warning on the service's line that names the service, quotes the value as written, and lists `api, worker, scheduler, gateway`.
3. **Given** a service with no `kind`, a bare `{ kind }` or an empty `{ kind: }`, **When** `validate` runs, **Then** it reports nothing about that service's kind.

---

### User Story 2 - See a service's kind in the diagrams (Priority: P1)

A modeler declares `service Billing { kind: api, team: payments }` and opens the context, containers or dataflow diagram.
The Billing box shows `api, team payments` under its name.

**Why this priority**: the reader of a containers diagram asks what sort of component each box is; today the declared kind is dropped.

**Independent Test**: Draw the context, containers and dataflow diagrams for a model with services that have a kind and a team, a kind and no team, a team and no kind, an invalid kind, and neither.

**Acceptance Scenarios**:

1. **Given** `service Billing { kind: api, team: payments }` that issues a command, **When** the context, containers or dataflow diagram is drawn, **Then** the Billing box shows `api, team payments` under its name.
2. **Given** `service Mailer { kind: worker }` with no team that issues a command, **When** the same diagrams are drawn, **Then** the Mailer box shows `worker`.
3. **Given** a service with no kind, or with a kind that is not an allowed value, **When** the same diagrams are drawn, **Then** its box shows `team <team>` or `service`, as today.
4. **Given** `service Billing { kind: api, team: payments }` that issues a command and is also the worker of a policy that runs `every 1 days`, **When** the containers or dataflow diagram is drawn, **Then** Billing is one box showing `api, team payments, runs every 1 days`.
5. **Given** `service Nightly { kind: scheduler }` with no team that is the worker of a policy that runs `every 1 days`, **When** the containers or dataflow diagram is drawn, **Then** its box shows `scheduler, runs every 1 days`.

---

### User Story 3 - Read the kind in the command-line outputs (Priority: P1)

An agent runs `eventline-axi actors` or `eventline-axi parse` on the same model and reads each service's kind.

**Why this priority**: agents read the outputs, not the pictures.

**Independent Test**: Run `actors` and `parse` in TOON, text and JSON on a model with services with a valid kind, an invalid kind, a bare or empty kind and no kind.

**Acceptance Scenarios**:

1. **Given** services with and without a valid kind, **When** `actors` runs, **Then** the columns are `kind, name, auth, tier, mfa, scope, team, component, attributes`, each service row shows its kind in `component` as written, valid or not, and an actor or a service with no kind, a bare `{ kind }` or an empty `{ kind: }` leaves `component` blank.
2. **Given** the same model, **When** `parse` runs, **Then** the services table has the columns `name, team, component, attributes`, filled the same way.
3. **Given** any service with a `kind` attribute, valid or not, **When** `actors` or `parse` runs, **Then** `kind` does not appear in its `attributes` cell.
4. **Given** `service Old { kind: internal }`, **When** `actors` or `parse` runs, **Then** its `component` cell shows `internal`, and `validate` still reports its `service-kind` warning.

---

### User Story 4 - Get the allowed values while typing (Priority: P2)

A modeler types `service Billing { kind: ` in the app editor and asks for completion.
The editor offers `api`, `gateway`, `scheduler` and `worker`.

**Why this priority**: the values are a fixed list the modeler should not have to look up.

**Independent Test**: Ask the completion source for suggestions with the caret after `kind: ` inside a service's braces, after `kind: s`, and after `kind: ` inside an actor's braces.

**Acceptance Scenarios**:

1. **Given** the caret right after `kind: ` inside `service Name { ... }`, **When** completion is forced, **Then** exactly `api`, `gateway`, `scheduler` and `worker` are offered, in that order.
2. **Given** the caret after `kind: s` inside a service's braces, **When** completion runs without being forced, **Then** only `scheduler` is offered, and no names or snippets such as `scenario`, `service` or `system`.
3. **Given** `kind: ` inside an `actor` declaration or anywhere outside a service's braces, **When** completion runs, **Then** no kind values are offered and completion behaves as today.
4. **Given** the app editor, **When** `service` is completed, **Then** the inserted template is still `service  { team: name }` with the caret on the name.

---

### Edge Cases

- A service with no `{ ... }` block behaves as today in every check, diagram and output.
- A bare `{ kind }` parses as `kind: true` and an empty `{ kind: }` as an empty string; both count as no kind everywhere: no finding, today's diagram line, a blank `component`, and no `kind` in `attributes`.
- A value in another case, such as `kind: API`, is not an allowed value: it gets the finding, is not shown in the diagrams, and shows as written in the `component` column.
- Existing models carry `kind: internal`, which the old completion template inserted; it gets the `service-kind` warning like any other invalid value. The four tests that use it (`test/service.test.js` line 10, `test/docs-site.test.js` lines 173 and 177, `test/playground.test.js` line 84) only parse or match the declaration line and run no check, so they do not change.
- A kind that does not match what the service does, such as `kind: api` on a scheduled policy worker, is shown as written and gets no finding.
- An undeclared command issuer keeps its `not declared` line; it has no kind.
- A policy worker that is not a declared service keeps today's box and line.
- `team` keeps its own column; other attributes stay free text in `attributes`.

## Clarifications

### Session 2026-12-14

- Q: What does `kind` mean? → A: The sort of component the service is. "A `service` is always internal" stays, and the actor, service or external guide is unchanged.
- Q: What are the allowed values? → A: `api`, `worker`, `scheduler` and `gateway`. `internal`, the old template value, gets the finding like any other invalid value.
- Q: How do the diagrams show the kind? → A: As text only, kind first on the line under the name: `api, team payments`, `worker` without a team, and `api, team payments, runs every 1 days` for a scheduled worker. No shape changes. The board, deployment and context map views stay as today. An invalid kind is not shown.
- Q: How is the clash with the existing `kind` column in `actors` resolved? → A: The language attribute stays `kind:`; the output column is named `component`, placed after `team`, in both `actors` and the `parse` services table.
- Q: How is `kind` checked? → A: A `warn` finding, exact lowercase match; a bare `{ kind }` or an empty `{ kind: }` counts as no kind and gets no finding.
- Q: Does a policy worker drawn as a service show its kind, and is the template changed? → A: The one merged box shows the kind; a kind that disagrees with what the service does is not flagged. The completion template stays `service  { team: name }`, and the values are offered by completion after `kind:`.

### Session 2026-12-14 (spec review)

- Q: Do the outputs hide an invalid kind as the diagrams do? → A: No. `actors` and `parse` show an invalid kind as written in the `component` column, and the `service-kind` warning still fires; only the diagrams hide an invalid kind.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `kind` MUST be a defined service attribute meaning the sort of component the service is. A service stays a component inside the system; `kind` does not make it external.
- **FR-002**: The allowed values of `kind` MUST be exactly `api`, `worker`, `scheduler` and `gateway`, listed in that order in the finding and the docs. They MUST be one frozen constant, `SERVICE_KINDS`, exported from `lib/keywords.js` and re-exported from `lib/index.js` so it reaches the browser bundle `site/eventline.js`. The check, the diagrams and the completion read that constant; `site/app/complete.js` receives it through its UMD factory (`require('../../lib/keywords.js')` in Node, `root.eventline.SERVICE_KINDS` in the browser), never a copy.
- **FR-003**: A service whose `kind` is a non-empty string that is not exactly one of the allowed values MUST get one `warn` finding with the id `service-kind`, on the service's declaration line, that names the service, quotes the value as written, and lists the allowed values, modeled on `trigger-type` in `lib/rules/core.js`. Matching is exact and case-sensitive. A service with no `kind`, a bare `{ kind }` (`true`) or an empty `{ kind: }` gets no finding.
- **FR-004**: The context, containers and dataflow diagrams MUST show a service's valid kind first on the line under its name, joined to the rest of the line by `, `: `<kind>, team <team>` with a team and `<kind>` without one. No box changes shape. The board (event model), deployment and context map views MUST stay as today.
- **FR-005**: In the diagrams, a service with no kind, a bare or empty kind, or a kind that is not an allowed value MUST show exactly today's line, `team <team>` or `service`. In the outputs, a kind that is not an allowed value MUST still show as written in `component` (FR-007).
- **FR-006**: In containers and dataflow, a declared service that is also a scheduled policy worker MUST stay one box, as `specs/011-service-team` made it, and show `<kind>, team <team>, runs <schedule>`, dropping the parts it lacks (`<kind>, runs <schedule>` with no team; today's `team <team>, runs <schedule>` or `service, runs <schedule>` with no valid kind). No finding compares the kind with what the service does.
- **FR-007**: `actors` MUST have the columns `kind, name, auth, tier, mfa, scope, team, component, attributes` in TOON, text and JSON. The existing `kind` column keeps `actor` or `service`. A service shows its kind in `component` as written and trimmed, whether or not it is an allowed value; an actor, and a service with no kind, a bare `{ kind }` or an empty `{ kind: }`, leave it blank (an empty string in JSON). `kind` MUST NOT appear in the `attributes` cell, whatever its value.
- **FR-008**: The `parse` services table MUST have the columns `name, team, component, attributes`, with `component` and `attributes` filled as in FR-007. `parse -f json` keeps the parsed model as today.
- **FR-009**: When the caret is in the value after `kind:` inside a `service` declaration's braces on the same line, the completion source `site/app/complete.js` MUST offer only the allowed values that start with the typed prefix, in alphabetical order (`api`, `gateway`, `scheduler`, `worker`), with no names and no snippets. In that position it MUST offer them for an empty prefix when forced and for a prefix of one or more characters without forcing. Everywhere else it MUST behave as today.
- **FR-010**: Completing `service` MUST still insert `service  { team: name }` with the caret at offset 8.
- **FR-011**: No existing category fits a service attribute, so `lib/rules/catalogue.js` MUST gain a category `attributes: 'What an actor or service attribute says'` in `CATEGORIES`, and the rule entry MUST be:
  `R('service-kind', 'core', 'warn', 'attributes', 'A service kind is not one of the allowed values', 'A service kind says what sort of component it is, and only api, worker, scheduler and gateway are defined, so the diagrams cannot show any other value.', 'Use one of api, worker, scheduler or gateway, or remove kind.')`.
  The finding message is `Service <name> has kind "<value>". Use api, worker, scheduler, gateway.`, built from `SERVICE_KINDS`. `docs/RULES.md` MUST be regenerated with `node scripts/build-rules-doc.js`.
- **FR-012**: The docs MUST change in exactly these places, one sentence per line with no em dashes:
  - `docs/ACTORS.md` service attributes table (lines 29 to 33): a `kind` row, `kind` | `api`, `worker`, `scheduler`, `gateway` | The sort of component the service is.
  - `docs/ACTORS.md` lines 45 to 48: add a sentence that a service's `kind` is the sort of component it is, that any other value gets a `service-kind` warning, and that a bare or empty `kind` counts as no kind; "A `service` is always internal" stays.
  - `docs/ACTORS.md` examples (lines 59 and 69) show a kind, as `service Billing { kind: api, team: payments }`, and the "Declaring a service has four effects" list (lines 86 to 91) says the box shows `api, team payments`, that the kind is checked, and that `actors` lists it in `component`.
  - `docs/ACTORS.md` line 187, the "Good" example: `service Payments { team: payments }` becomes `service Payments { kind: api, team: payments }`, so the one recommended example shows both defined attributes.
  - `docs/LANGUAGE.md` line 271: the services sentence says a service can state its `kind` and links to the values in `docs/ACTORS.md`.
  - `EVENTLINE-AXI.md` line 24: the `actors` column list becomes `kind,name,auth,tier,mfa,scope,team,component,attributes` (it lacks `team` today).
  - `EVENTLINE-AXI.md` lines 133 to 136: a service shows its kind in `component`, and the `parse` services table has `name`, `team`, `component` and `attributes`.
- **FR-013**: A service without `kind` MUST behave as today in every diagram, output and check, apart from a blank `component` cell.
- **FR-014**: The change ships as a minor version, set at merge, with a release note in the PR body that says: a new `service-kind` warning, which existing models with `kind: internal` will now see; `actors` (every format) and the `parse` TOON and text services table gain a `component` column; `actors` in every format and the `parse` TOON and text services table no longer carry `kind` inside `attributes`; and `parse -f json`, which prints the parsed model (`model.toJSON`), is unchanged and still carries `attributes.kind`.

### Key Entities

- **Service**: `{ name, attributes, line }` from `service Name { key: value, ... }`, already in the parsed model; `kind` is read from `attributes.kind`, so the parser and the parsed model do not change.
- **Allowed service kinds**: one constant list, `api, worker, scheduler, gateway`, used by the check, the finding text, the diagrams, the outputs and the completion.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a model with `service Billing { kind: api, team: payments }`, `service Mailer { kind: worker }`, `service Ledger { team: finance }` and `service Old { kind: internal }`, where each issues one command and Billing is also the worker of a policy that runs `every 1 days`: `validate` reports exactly one `service-kind` warning, on Old, listing `api, worker, scheduler, gateway`.
- **SC-002**: For the same model, the context diagram shows `api, team payments` on Billing, `worker` on Mailer, `team finance` on Ledger and `service` on Old; the containers and dataflow diagrams show the same, except Billing is one box with `api, team payments, runs every 1 days`.
- **SC-003**: For the same model, `actors` in every format and the `parse` TOON and text services table show `api` for Billing, `worker` for Mailer, `internal` for Old and a blank `component` for Ledger, and no `attributes` cell contains `kind`.
- **SC-004**: Forced completion after `kind: ` inside a service offers exactly `api`, `gateway`, `scheduler`, `worker`; unforced completion after `kind: s` offers exactly `scheduler`; completion after `kind: ` inside an actor offers none of them.
- **SC-005**: All existing tests pass and `node scripts/build-site.js` leaves the site tests passing. The only existing assertions that change are in `test/cli-commands.test.js`: the `actors` rows and TOON header (lines 64 to 74) and the two `parse` services table assertions (lines 93 and 120); line 81 reads `[kind, name, team, attributes]` and does not change. New tests cover SC-001 in `test/rules.test.js`, SC-002 in `test/diagram.test.js`, SC-003 in `test/cli-commands.test.js`, and SC-004 in `test/app-complete.test.js`. No guarantee golden or example declares a service kind, so no golden changes.
- **SC-006**: The changed P0 functions are the new service-kind rule and `check` in `lib/rules/core.js`, `serviceSub` and `people` in `lib/diagram/system.js`, and `suggest` in `site/app/complete.js`; each gets an updated Performance & Risk Budget block, and any new P0 function gets one. `node scripts/bench.js` runs before and after and both tables go in the PR. `scripts/bench.js` does not call `suggest`, so `suggest` is also timed directly, before and after, on a 30 kB model text with the caret after `kind: ` in a service and after an ordinary word, and both timings go in the PR.

## Assumptions

- "Completion" means the one completion source, `site/app/complete.js`, used by the app editor; the home page playground has no completion.
- `suggest` offers no attribute values today and needs two characters unless forced, so FR-009 is a new branch in a P0 function already over its complexity target (CC 9 against 8); the plan keeps the new branch in its own function.
- The check is a model rule, not a parse error, so a model with an invalid kind still parses and draws.
- `component` shows whatever non-empty string `kind` holds, so an agent sees the written value next to the `service-kind` warning; only the diagrams filter by `SERVICE_KINDS`.
- No other actor or service attribute becomes checked.
