# Feature Specification: Draw a policy worker as its service in the deployment diagram

**Feature Directory**: `specs/018-deployment-service`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #96 (https://github.com/bytesbybrandon/eventline/issues/96): PR #79 made the containers and dataflow diagrams draw a policy worker whose name matches a declared service as that service. The deployment diagram still draws it as an anonymous async worker (`lib/diagram/system.js`, the loop over workers). Draw it as the service in the deployment diagram too, and add the deployment diagram to the list of service effects in `docs/ACTORS.md`. This is diagram code, so rebuild the site and include `node scripts/bench.js` before and after in the PR."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See a service, not an anonymous worker, in each region (Priority: P1)

A modeler declares `service Billing { kind: api, team: payments }`, names `billing` as the worker of a policy, and declares `region: eu-west, us-east` in the system block.
In the deployment diagram each region shows a Billing box that reads as the declared service, the way the containers and dataflow diagrams already draw it, instead of a `billing` box that says `async worker`.

**Why this priority**: it is the whole issue; the deployment diagram is the only system diagram that still hides a declared service behind an anonymous worker.

**Independent Test**: Draw the deployment diagram for a model with two regions, a declared service that is an event-triggered policy worker, a declared service that is a scheduled policy worker, and an undeclared policy worker.

**Acceptance Scenarios**:

1. **Given** `service Billing { kind: api, team: payments }` and a policy `-> billing -> charge(id)` triggered by an event, **When** the deployment diagram is drawn, **Then** each region has one box labelled `Billing`, as declared, with the line and shape chosen in Q1 under Clarifications [NEEDS CLARIFICATION: Q1], fed by the same shard or Command API arrow as today.
2. **Given** a declared service that is the worker of a policy that runs `every 1 days`, **When** the deployment diagram is drawn, **Then** its box shows the line chosen in Q1 for a scheduled service.
3. **Given** a policy worker whose name matches no declared service, **When** the deployment diagram is drawn, **Then** its box, line and arrows are exactly as today: `async worker`.
4. **Given** `service Billing` and a worker written `billing` or `BILLING`, **When** the deployment diagram is drawn, **Then** the match ignores case, as in the containers and dataflow diagrams.

---

### User Story 2 - Read the same picture in Mermaid and DOT (Priority: P2)

A modeler exports the deployment diagram with `eventline-axi diagram -k deployment -f mermaid` or `-f dot`.
The service box carries the same label and line as in the SVG.

**Why this priority**: the exports are built from the same graph, so they follow without extra work, but a test pins it.

**Independent Test**: Export the model from User Story 1 as Mermaid and DOT and look for the service label and its line.

**Acceptance Scenarios**:

1. **Given** the model from User Story 1, **When** it is exported as Mermaid or DOT, **Then** each region's service box shows `Billing` and the same line as the SVG, with the shape `lib/diagram/export.js` gives its box kind.

---

### User Story 3 - Find the deployment diagram in the list of service effects (Priority: P2)

A reader of `docs/ACTORS.md` checks what declaring a service changes.
The effect that says a matching policy worker is drawn as the service lists the deployment diagram beside containers and dataflow.

**Why this priority**: the issue asks for it; the docs must not say the deployment diagram still draws an anonymous worker.

**Independent Test**: Read the "Declaring a service has five effects" list in `docs/ACTORS.md`.

**Acceptance Scenarios**:

1. **Given** the docs after the change, **When** a reader reads the service effects, **Then** the policy worker effect names the containers, dataflow and deployment diagrams.

---

### Edge Cases

- A model with no `region:` still gets the `NO_REGIONS` error for the deployment diagram, as today.
- A boundary limited by `@cost(regions=n)` limits only shard boxes today; a service box, like a worker box, appears in every region.
- A service that is the worker of several policies is one box per region, as a worker is today, fed by every boundary that emits one of its triggers.
- A service with an invalid `kind`, a bare `{ kind }` or an empty `{ kind: }` shows the same line `serviceSub` gives it in the other diagrams (no kind shown).
- A declared service that runs no policy, such as one that only issues commands: whether it appears is Q2 under Clarifications [NEEDS CLARIFICATION: Q2].
- No example in `examples/` declares a service, and no guarantee golden draws a deployment diagram with a declared service, so no golden or site example changes.

## Clarifications

_Pending: two questions are open for the owner._

- Q1 [NEEDS CLARIFICATION]: What does a service box in the deployment diagram look like? Today a policy worker there is a dashed pill (a dashed rounded box in DOT) with `async worker` under its name and no schedule, while containers and dataflow draw a matching declared service as a solid pill (an ellipse in DOT) with the `serviceSub` line, such as `api, team payments, runs every 1 days`. Options:
  - A: the containers look, with the schedule: solid pill, `api, team payments, runs every 1 days`, or `api, team payments` when it runs on an event.
  - B: the containers look, without the schedule: solid pill, `api, team payments` always, since no deployment worker shows a schedule today.
  - C: keep the dashed worker shape and only use the service name and line from A.
  - D: change only the label to the declared name and keep `async worker`.
- Q2 [NEEDS CLARIFICATION]: Does a declared service that runs no policy, such as `service Gateway { kind: gateway }` that only issues commands, appear in the deployment diagram? Options:
  - A: no; it stays out of scope, since the model does not say where such a service runs and the diagram draws only what the model states.
  - B: yes, in every region, with an arrow into that region's Command API.
  - C: no here, and a separate issue decides it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: In the deployment diagram, a policy worker whose name matches a declared service, without regard to case, MUST be drawn in each region as that service: labelled with the service's declared name as written in the `service` line (`Billing`, not the policy's `billing`), with the line and shape chosen in Q1. The match MUST be the same one containers and dataflow use.
- **FR-002**: The service box MUST keep today's arrows: from each live shard that emits one of its triggers, else from the region's Command API.
- **FR-003**: The service box MUST keep the id `<region>:worker:<name>` it has today, so a policy's `@link` and the editor's source-line mapping still reach it. Its default link MUST open the service's box in the containers diagram (`service:<slug>`), since containers has no `worker:<name>` box for a declared service.
- **FR-004**: A policy worker that matches no declared service MUST be drawn exactly as today.
- **FR-005**: The Mermaid and DOT exports MUST show the same label and line, since they are built from the same graph; no change to `lib/diagram/export.js` is expected.
- **FR-006**: Declared services that run no policy follow Q2 [NEEDS CLARIFICATION: Q2].
- **FR-007**: `docs/ACTORS.md`, the effect that begins "A policy worker with the same name", MUST name the containers, dataflow and deployment diagrams, one sentence per line with no em dashes. `.documentation/project.json` is refreshed with the `docs-steward` skill in maintain mode.
- **FR-008**: The change ships as a minor version, set at merge, with a release note in the PR body: the deployment diagram draws a policy worker that is a declared service as that service.

### Key Entities

- **Service**: `{ name, attributes, line }`, already in the parsed model; no parser change.
- **Worker**: an entry of `workersOf(model)`, keyed by the worker name as written in the policy, with its triggers and schedules.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a model with `region: eu-west, us-east`, `service Billing { kind: api, team: payments }` as an event-triggered policy worker, `service Nightly { kind: scheduler }` as a policy worker that runs `every 1 days`, and an undeclared worker `sweeper`, the deployment diagram has in each region one `Billing` box and one `Nightly` box with the Q1 line, and one `sweeper` box with `async worker`.
- **SC-002**: For the same model, the Mermaid and DOT exports contain each service label and its line.
- **SC-003**: All existing tests pass and `node scripts/build-site.js` leaves the site tests passing. New tests cover SC-001 and SC-002 in `test/diagram.test.js` and the default link in `test/links.test.js`. The one existing assertion that changes is `test/diagram.test.js` line 444, which says the deployment diagram does not change with a team; under Q1 A, B or C it does, so it moves to the new deployment test. No guarantee model or example declares a service, so no golden changes.
- **SC-004**: The changed P0 functions (`regionReaders` in `lib/diagram/system.js`, `fromDeployment` in `lib/diagram/links.js`) get updated Performance & Risk Budget blocks, and `node scripts/bench.js` runs before and after with both tables in the PR.

## Assumptions

- "Draw it as the service" means the same matching rule and the same `serviceSub` helper the containers and dataflow diagrams use since PR #79, #91 and #92; no new matching rule.
- Specs 011 and 014 kept the deployment view unchanged because it drew no declared service; this ticket is the deliberate exception for policy workers.
- The deployment diagram stays a per-region picture of what runs in the stack; actors and outside systems stay out of it.
