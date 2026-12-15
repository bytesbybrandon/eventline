# Feature Specification: Draw a policy worker as its service in the deployment diagram

**Feature Directory**: `specs/018-deployment-service`

**Created**: 2026-12-14

**Status**: Implemented

**Input**: User description: "Issue #96 (https://github.com/bytesbybrandon/eventline/issues/96): PR #79 made the containers and dataflow diagrams draw a policy worker whose name matches a declared service as that service. The deployment diagram still draws it as an anonymous async worker (`lib/diagram/system.js`, the loop over workers). Draw it as the service in the deployment diagram too, and add the deployment diagram to the list of service effects in `docs/ACTORS.md`. This is diagram code, so rebuild the site and include `node scripts/bench.js` before and after in the PR."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See a service, not an anonymous worker, in each region (Priority: P1)

A modeler declares `service Billing { kind: api, team: payments }`, names `billing` as the worker of a policy, and declares `region: eu-west, us-east` in the system block.
In the deployment diagram each region shows a Billing box that reads as the declared service, the way the containers and dataflow diagrams already draw it, instead of a `billing` box that says `async worker`.

**Why this priority**: it is the whole issue; the deployment diagram is the only system diagram that still hides a declared service behind an anonymous worker.

**Independent Test**: Draw the deployment diagram for a model with two regions, a declared service that is an event-triggered policy worker, a declared service that is a scheduled policy worker, and an undeclared policy worker.

**Acceptance Scenarios**:

1. **Given** `service Billing { kind: api, team: payments }` and a policy `-> billing -> charge(id)` triggered by an event, **When** the deployment diagram is drawn, **Then** each region has one box labelled `Billing`, as declared, drawn as a solid pill like the containers service box, with `api, team payments` under its name, fed by the same shard or Command API arrow as today.
2. **Given** a declared service that is the worker of a policy that runs `every 1 days`, **When** the deployment diagram is drawn, **Then** its box shows the `serviceSub` line with the schedule, such as `scheduler, runs every 1 days`.
3. **Given** a policy worker whose name matches no declared service, **When** the deployment diagram is drawn, **Then** its box, line and arrows are exactly as today: `async worker`.
4. **Given** `service Billing` and policies whose workers are written `billing`, `Billing` and `BILLING`, **When** the deployment diagram is drawn, **Then** the match ignores case, as in the containers and dataflow diagrams, and each region has one `Billing` box, not one per spelling, fed by the triggers of all three.

---

### User Story 2 - Read the same picture in Mermaid and DOT (Priority: P2)

A modeler exports the deployment diagram with `eventline-axi diagram deployment <file> -f mermaid` or `-f dot`.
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

### User Story 4 - Follow links to and from a service box (Priority: P2)

A modeler clicks a policy on the board, a service box in containers, or a service box in a region, and lands on the same service in the next diagram; an `@link` on the policy shows on its service boxes, and selecting a service box shows the policy's source lines.

**Why this priority**: since #79 the board, a policy's `@link` and its source lines point at containers and dataflow `worker:<name>` boxes that are not drawn for a declared service, so those links are dropped; the owner asked to fix it here.

**Independent Test**: Build the link map and source ranges for the SC-005 model.

**Acceptance Scenarios**:

1. **Given** the SC-005 model, **When** links are built, **Then** they match SC-005 and every link lands on a drawn box.

---

### Edge Cases

- A model with no `region:` still gets the `NO_REGIONS` error for the deployment diagram, as today.
- A boundary limited by `@cost(regions=n)` limits only shard boxes today; a service box, like a worker box, appears in every region.
- A service that is the worker of several policies, under one spelling or several that differ only in case, is one box per region, fed by every live boundary that emits a trigger of any of those policies. Its line is the one containers shows (FR-001).
- A service with an invalid `kind`, a bare `{ kind }` or an empty `{ kind: }` shows the same line `serviceSub` gives it in the other diagrams (no kind shown).
- A declared service that runs no policy, such as one that only issues commands, does not appear in the deployment diagram, as today.
- No example in `examples/` declares a service, and no guarantee golden draws a deployment diagram with a declared service, so no golden or site example changes.

## Clarifications

### Session 2026-12-14

- Q: What does a service box in the deployment diagram look like? → A: The containers look: the box kind `actor` (a solid pill in SVG, an ellipse in DOT), the declared name, and the `serviceSub` line with the schedule, such as `api, team payments, runs every 1 days`, or `api, team payments` when it runs on an event.
- Q: Does a declared service that runs no policy appear in the deployment diagram? → A: No. The model does not say where such a service runs, and a diagram draws only what the model states.
- Q: Which id and default link does the service box have? → A: It keeps the id `<region>:worker:<name>`, so a policy's `@link` and the source-line mapping still reach it, and its default link opens the containers `service:<slug>` box, since the old target `worker:<name>` does not exist in containers for a declared service.

### Session 2026-12-14 (spec review)

- Q: Policies whose worker names differ only in case, such as `billing` and `BILLING`, matching one service: one box or several? → A: One box per region, as containers draws one. Its id uses the spelling seen first, and its line is the containers line (FR-001, FR-003).
- Q: Is the older link gap, where the board, a policy's `@link` and its source lines point at containers and dataflow `worker:<name>` boxes that are not drawn for a declared service, fixed here? → A: Yes, in this change, with tests (FR-009, FR-010, SC-005).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: In the deployment diagram, a policy worker whose name matches a declared service, without regard to case, MUST be drawn in each region as that service: labelled with the service's declared name as written in the `service` line (`Billing`, not the policy's `billing`), with the box kind `actor` the containers service box has. The match MUST be the same one containers and dataflow use. All spellings of the worker that match one service MUST make one box per region. Its line MUST equal the containers line for that service: spellings are taken in the order they first appear as a policy worker in the model, and the line is `serviceSub(service, s)` where `s` is the first schedule among the policies of the spelling that first appears last, or no schedule when that spelling's policies have none. With one spelling this is simply its first schedule, such as `api, team payments, runs every 1 days`.
- **FR-002**: The service box MUST keep today's arrows: from each live shard that emits a trigger of any of its policies, once per shard, else from the region's Command API.
- **FR-003**: The service box id MUST be `<region>:worker:<spelling>`, where `<spelling>` is the spelling that first appears as a policy worker in the model; with one spelling this is today's id. A policy's `@link` and the editor's source-line mapping MUST reach it whatever spelling the policy uses. Its default link MUST open the service's box in the containers diagram (`service:<slug>`).
- **FR-004**: A policy worker that matches no declared service MUST be drawn exactly as today.
- **FR-005**: The Mermaid and DOT exports MUST show the same label and line, since they are built from the same graph; no change to `lib/diagram/export.js` is expected.
- **FR-006**: A declared service that runs no policy MUST NOT appear in the deployment diagram.
- **FR-007**: The docs MUST change in exactly these places, one sentence per line with no em dashes: in `docs/ACTORS.md`, the second service effect says a service also appears in the deployment diagram when it is a policy worker, and the effect that begins "A policy worker with the same name" names the containers, dataflow and deployment diagrams; in `EVENTLINE-AXI.md`, the `deployment` row of the diagram table (line 82) says a worker that is a declared service is drawn as that service and lists `service` under "Comes from". `.documentation/project.json` is refreshed with the `docs-steward` skill in maintain mode.
- **FR-008**: The change ships as a minor version, set at merge, with a release note in the PR body: the deployment diagram draws a policy worker that is a declared service as that service.
- **FR-009**: Links MUST treat a policy worker that is a declared service as the `service:<slug>` box in containers and dataflow, which is the only box drawn for it there: the board's `pol:<worker>` and `policy:<name>` default links open `service:<slug>` in containers (and dataflow for a named policy) instead of `worker:<worker>`, once per service; a policy's `@link` and source-line mapping (`elements()` in `lib/diagram/links.js`) map the policy to `service:<slug>` in containers and dataflow and to the FR-003 id in the deployment diagram. A policy worker that is no declared service keeps `worker:<worker>` everywhere.
- **FR-010**: A `service:<slug>` box MUST get default links: in containers, to the same id in context and dataflow, then to the board boxes of its policies when it is a policy worker; in dataflow, to the board boxes of its policies, then to the same id in containers. Targets that are not drawn are dropped, as for every link.

### Key Entities

- **Service**: `{ name, attributes, line }`, already in the parsed model; no parser change.
- **Worker**: an entry of `workersOf(model)`, keyed by the worker name as written in the policy, with its triggers and schedules.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a model with `region: eu-west, us-east`, `service Billing { kind: api, team: payments }` as an event-triggered policy worker, `service Nightly { kind: scheduler }` as a policy worker that runs `every 1 days`, and an undeclared worker `sweeper`, the deployment diagram has in each region one `Billing` box with `api, team payments` and one `Nightly` box with `scheduler, runs every 1 days`, both of kind `actor`, and one `sweeper` box with `async worker`.
- **SC-002**: For the same model, the Mermaid and DOT exports contain each service label and its line.
- **SC-003**: All existing tests pass and `node scripts/build-site.js` leaves the site tests passing. New tests cover SC-001 and SC-002 in `test/diagram.test.js`, and SC-005 in `test/links.test.js`. The one existing assertion that changes is `test/diagram.test.js` line 444, `BUILDERS.deployment(team)` equals `BUILDERS.deployment(plain)`: it leaves the test, whose title becomes `service team: the board and context map do not change with a team`, and the new deployment test checks the team instead. No guarantee model or example declares a service, so no golden changes.
- **SC-004**: Every changed P0 function gets an updated Performance & Risk Budget block, and any new P0 function gets one: in `lib/diagram/system.js`, `regionReaders` and `deployment`; in `lib/diagram/links.js`, `linkIndex`, `fromContainers`, `fromDataflow`, `fromDeployment`, `fromEventModel` (its `pol:` and `policy:` entries in `BOARD_LINKS`) and `elements`. `node scripts/bench.js` runs before and after, with both tables in the PR.
- **SC-005**: For a model with `service Billing`, a named policy `Charge` with worker `billing`, an unnamed policy with worker `BILLING`, and `region: a`: the board's `policy:Charge` and `pol:BILLING` open containers `service:billing`; `a:worker:billing` opens containers `service:billing`; containers `service:billing` opens context and dataflow `service:billing`; an `@link` on either policy appears on containers and dataflow `service:billing` and on `a:worker:billing`; `sourceRanges` for containers, dataflow and deployment gives those boxes both policies' lines; and every link lands on a drawn box.

## Assumptions

- "Draw it as the service" means the same matching rule and the same `serviceSub` helper the containers and dataflow diagrams use since PR #79, #91 and #92; no new matching rule.
- Specs 011 and 014 kept the deployment view unchanged because it drew no declared service; this ticket is the deliberate exception for policy workers.
- The deployment diagram stays a per-region picture of what runs in the stack; actors and outside systems stay out of it.
