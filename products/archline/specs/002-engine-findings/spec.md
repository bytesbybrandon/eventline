# Feature Specification: Fix the engine correctness findings

**Feature Directory**: `specs/002-engine-findings`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Issue #12 (https://github.com/bytesbybrandon/archline/issues/12): Fix the engine correctness findings."
An independent review of the engine adopted in #10 found diagrams that a system designer would call wrong: elements drawn twice, arrows with nothing behind them, requirements landing on the wrong part of the system, and microservices that do not own their data.
The recorded scenarios pin today's behavior, so these must be fixed before issue #4 restructures the engine, or the restructure will lock them in.
The owner decided three open questions on 2026-12-17 (see Clarifications); the remaining choices follow the review, the intent docs and the decisions below, and the owner may adjust them later.

## Conventions

These hold for every rule in this spec.

- **Arrow direction** (amended 2026-12-21 by spec 004, the Dyad standard): every edge points from the node that starts the interaction; a request, command, query or read points from the caller to the callee; an edge started by its head node is a pull (`pull: true`, drawn dashed): event triggers from a bus or event store, `project` into a read model, `dequeue`, and `outbox events`.
- **The owner of a command**: in a monolith, the API; in microservices, the service for the command's context, else its boundary; a command with neither, or a command a worker calls that no service declares, belongs to the core service.
- **The core service**: exists in microservices whenever a command, worker call, policy or read model falls back to it under these rules, and is dropped otherwise; the microservices baseline with no model has it.
- **The owner of a policy**: the service for the policy's context, else the service that owns the command it calls, else the service whose commands record the same events it records, else the service that records its trigger event, else the core service; in a monolith, the API. (Amended 2026-12-17 after the second review, N2.)
- **The owner of a read model**: the service for its context, else the service that records the most distinct events among its sources, ties going to the service listed first in the model; a read model with no recorded sources belongs to the core service; in a monolith, the API.
- **Where projections read**: a read model projects the events in its owner's store, including a store its owner shares through a group (or that store's replica), labelled `project` in both persistences, and every other event (other services' and unrecorded ones) from the bus; in a monolith, from the single store, or from the bus where the monolith has one.
- **Cross-service reads**: a reader that is not a read model's owner reads it through the owner (reader to owner `read`, owner to read model `read`); the owner reads it directly (`read`).
- **Allowed components with no model trace**: the baseline's components (client, entry tier, store, and in microservices the core service and its store), style infrastructure (load balancer, gateway, event bus, outbox relays), and requirement infrastructure (caches, replicas, queues, burst consumers, autoscaling, health checks, zones). Everything else traces to the model, a `.arch` line, or a requirement.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Each model element appears once, with only real interactions (Priority: P1)

An architect imports an eventline model and sees each actor, worker and policy once, connected only by interactions the model states.

**Why this priority**: Duplicate boxes and invented arrows make the diagram untrustworthy, and constitution principle VI requires every component to trace to something.

**Independent Test**: Import the bundled models in each topology and persistence and check the scenarios below against the view.

**Acceptance Scenarios**:

1. **Given** a name that issues commands and is also a policy worker (`charger` in `contexts.dsl`), **When** the model is imported, **Then** it is one worker box, and its commands go directly to their owner, never through the load balancer or gateway as an outside client.
2. **Given** a command declared twice for the same issuer (`ingestCharge` in `payment-webhook.dsl`), **When** the model is imported, **Then** the issuer's arrow and every trace ref list each name once.
3. **Given** a policy with no worker (`orphan-event` in `service-worker.dsl`), **When** the model is imported, **Then** it is one automation box labelled with the policy's name, or `<trigger event> policy` when unnamed, or `<schedule> policy` for a scheduled one (such as `every 1 hours policy`), with role and kind `automation`, and trace refs to its trigger event (or its schedule) plus the policy's name when it has one.
4. **Given** a policy that records events (`trending-analyzer` in `twitter-pure.dsl`), **When** the model is imported, **Then** its worker or automation writes those events to its owner's store (labelled for the persistence), and has no arrow to the entry tier.
5. **Given** a worker that calls a command, **When** the model is imported, **Then** there is exactly one arrow for that call, labelled with the command, to the command's owner; no `invoke` arrow exists anywhere.
6. **Given** an actor that sends no commands (`Admin` in `twitter-pure.dsl`), **When** the model is imported, **Then** it has no arrow.
7. **Given** a command or policy that reads read models with `from [...]` (`makeRequest` in `rate-limiter.dsl`), **When** the model is imported, **Then** the reader (the command's owner, or the policy's worker or automation) reads each read model per the Conventions' cross-service rule, with arrows labelled `read`.

---

### User Story 2 - Requirements act where they matter (Priority: P1)

An architect records non-functional requirements and sees each one change the part of the system it is about.

**Why this priority**: A requirement that lands in the wrong place teaches the wrong design.

**Independent Test**: Record each requirement on each style's baseline, on an imported model in each topology and each persistence, and on microservices with a store group, a unit and a fixed count, and check the scenarios below.

**Acceptance Scenarios**:

1. **Given** availability targets of 99.99 then 99.999, **When** both are recorded, **Then** the health-check component shows 99.999, matching the metrics.
2. **Given** any requirement that gives the entry tier more than one instance, including fault tolerance, **When** it is recorded, **Then** every outside client enters through the load balancer.
3. **Given** slow reads, **When** recorded, **Then** one cache is added for each store that has read models (one in a monolith, one per owning service's store in microservices), and the owner queries those read models through it (owner to cache `query`, cache to each read model `miss/fill`); a store with no read models gets no cache, except that when the whole model has no read models, one cache sits between each writer and its store.
4. **Given** read-heavy slow reads, **When** recorded, **Then** a read replica of each such store is added, typed like its store (an event store's replica is an event store), the store replicates to it, and the read models project from the replica instead of the primary; every cache has exactly one backing source per read model (and, where the whole model has no read models, the cache between a writer and its store fills from that store's replica), and every arrow uses the labels of the chosen persistence (`append` for event-sourced, `write` for state).
5. **Given** a traffic burst, **When** recorded, **Then** for each store, its writers enqueue to one queue, one burst consumer dequeues and writes the store, and the writers no longer write that store directly; the consumer is a separate box whose trace refs name the services it writes for. This applies to every write until operation profiles (`arch.ops`) can mark which commands may be queued.
6. **Given** a traffic burst, **When** recorded, **Then** one autoscaling component has a `scale` arrow to each entry-tier instance and each service that follows traffic, none to services with a fixed count, and is absent when nothing follows traffic.

---

### User Story 3 - Microservices own their data (Priority: P1)

An architect splits the backend into services and sees each service own its store, its events and its read models, with events between services on a bus.

**Why this priority**: Database per service is the point of the microservices topology; the current drawing breaks it.

**Independent Test**: Import `contexts.dsl`, `twitter-pure.dsl` and `rate-limiter.dsl` in microservices with each mode and persistence, and check the scenarios below.

**Acceptance Scenarios**:

1. **Given** microservices with any mode and persistence, including the baseline with no model, **When** drawn, **Then** there is one event bus; each service's store publishes to it (through one outbox relay per store for a state store, directly for an event store); workers and automations consume events only from the bus, and projections follow the Conventions' rule.
2. **Given** a monolith, **When** drawn, **Then** it keeps today's rule: a bus and outbox relay only for event-driven over a state store, and otherwise consumers read the single store.
3. **Given** events recorded by commands or policies, **When** imported in microservices, **Then** each event is listed only by the store of the service that owns its recorder.
4. **Given** events no command or policy records (`user-created` in `twitter-pure.dsl`), **When** imported, **Then** they are listed only by the bus, and each trigger reaches its consumer exactly once.
5. **Given** a read model, **When** imported in microservices, **Then** it belongs to its owner per the Conventions, projects per the Conventions, and queries go gateway, owner, read model.
6. **Given** a `unit` of two services, **When** drawn, **Then** each service keeps its own box and store, the two are shown inside a unit group, and `scale <unit> fixed <n>` gives each member n instances unless a member has its own `scale` line, which wins for that member.
7. **Given** a state store in microservices, **When** imported, **Then** each database's trace refs list the events its service records.

---

### User Story 4 - The baseline reads as a working system (Priority: P2)

A person opening archline with no model sees a service that writes and reads its store, named the same in every style.

**Why this priority**: A baseline with only a query arrow reads as a read-only system, and a renamed entry contradicts "toggling changes only how components talk".

**Independent Test**: Open each style's baseline.

**Acceptance Scenarios**:

1. **Given** any style, **When** the baseline is shown, **Then** each writer has a write arrow to its store labelled for the persistence, as well as its query arrow.
2. **Given** a monolith in either mode, **When** the baseline is shown, **Then** the entry tier is labelled `API Server`.

---

### Edge Cases

- A worker name that differs only in case from an issuer is the same element.
- Every service has a fixed count: a burst adds queues and consumers but no autoscaling.
- A service may be in at most one `group` or `unit` (today's `.arch` rule stays); a unit member cannot also be in a store group.
- A twitter-style model where every command has a context: the core service still exists when a worker calls an undeclared command.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each eventline actor, worker and policy MUST appear as at most one box; a name that both issues commands and works for a policy MUST be one worker box.
- **FR-002**: Edge labels and trace refs MUST list each name once.
- **FR-003**: A policy with no worker MUST be drawn as an automation per User Story 1, scenario 3.
- **FR-004**: Every component MUST trace to the model, a `.arch` line or a requirement, or be one of the allowed components in Conventions; arrows MUST follow the Conventions' direction; there MUST be no `invoke` arrows and no arrows from actors that send no commands.
- **FR-005**: Commands MUST go to their owner per Conventions; policies that record events MUST write them to their owner's store.
- **FR-006**: `from [...]` reads MUST be drawn per User Story 1, scenario 7.
- **FR-007**: Requirement effects MUST land per User Story 2, and relation labels and replica types MUST follow the persistence.
- **FR-008**: Microservices MUST have one event bus for every mode and persistence, including the baseline; stores publish to it per User Story 3, scenario 1; ADR-0009 MUST be updated to say so.
- **FR-009**: Each recorded event MUST be listed only by its recorder's owner's store; unrecorded events MUST be listed only by the bus.
- **FR-010**: Each read model MUST have one owner per Conventions, and in microservices queries MUST pass through it.
- **FR-011**: A `unit` MUST keep each member's box and store and MUST only group deployment; a member's own `scale` line MUST win over its unit's; only `group` shares a store; ADR-0009 MUST be updated to say so.
- **FR-012**: The baseline MUST show write arrows and the `API Server` label per User Story 4.
- **FR-013**: Each fix MUST be preceded by a committed test or recording change that fails on the code before the fix; the PR MUST list every changed recording with the finding behind it; constitution principle VI's tracing test MUST be updated to the Conventions' allowed list and pass.
- **FR-014**: The timeline MUST keep listing requirements only.

### Key Entities

- **Automation**: a policy with no worker; role and kind `automation`; labelled with its policy's name or `<trigger event> policy`.
- **Event bus**: in microservices, the only channel for events between services and the only holder of unrecorded events.
- **Burst consumer**: one per store, writing queued writes to it; trace refs name the services it writes for.
- **Unit**: a group around member services that keep their own boxes and stores.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each finding F1 to F8, Q1, Q2, Q3 (including replica typing), Q4, Q5, Q6, Q7, Q8, Q10, Q12, Q13 (write arrow and entry label) and Q14 has a test or recorded scenario that fails at the commit before its fix and passes after, visible in the PR's commits.
- **SC-002**: A check over every recording finds no duplicate entry in any label or trace list, no `invoke` arrow, and no component outside the Conventions' allowed list without a trace.
- **SC-003**: A check over every microservices recording finds no worker, automation or read model consuming from a store of another service, and no event listed by two stores.
- **SC-004**: The full test suite and the disclosure check pass in CI, and the PR lists every changed recording with the finding behind it.

## Assumptions

- The reviewer's findings (issue #12) describe current behavior; each is reproduced by a failing test before it is fixed.
- Out of scope, each opened as its own issue when this merges: replica conventions and per-service sizing (Q9, with `arch.ops`), zone membership (Q11), and what `readmodel from [...]` means (raised on eventline).
- The stopgap site needs no changes; it draws whatever the view holds.

## Clarifications

### Session 2026-12-17

- Q: What does a `unit` do to stores? → A: A unit deploys services together and keeps each service's store; only `group` shares a store.
- Q: Do event-sourced microservices without a bus read each other's stores? → A: No; in microservices, events between services travel through a bus for both persistences; a monolith keeps reading its own event store.
- Q: What does the timeline show? → A: Requirements only for now; revisit when the `.arch` editor work starts.
- Q: Do request-response microservices also get a bus? → A: Yes; eventline models still carry events between services and workers need a channel, so request-response changes only how services call each other (owner confirmed 2026-12-17).
