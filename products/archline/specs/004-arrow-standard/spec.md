# Feature Specification: Adopt the Dyad arrow standard

**Feature Directory**: `specs/004-arrow-standard`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Issue #24 (https://github.com/bytesbybrandon/archline/issues/24): Adopt the Dyad arrow standard."
The owner chose the Dyad workbench's arrow standard on 2026-12-20 (#21; Dyad commit `18ff650`): every edge points from the node that starts the interaction, and an edge started by its head node is a pull, marked and drawn dashed.
archline already points requests, commands and queries from caller to callee, so most edges keep their direction; what changes is the pull marking, the outbox relay's first edge, and the cache for slow reads, which becomes cache-aside.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pulls are visible (Priority: P1)

An architect reading the diagram can tell which edges are pulled by their receiver (a consumer polling, a worker taking work, a read model catching up) from edges pushed by their sender.

**Why this priority**: It is the point of the standard: who starts each interaction.

**Independent Test**: For every recording, check each edge's pull flag against the table in FR-001.

**Acceptance Scenarios**:

1. **Given** any recording, **When** its edges are read, **Then** exactly these are pulls: an event store or bus triggering a worker, automation or service with an event name; `project` into a read model from a store, replica or bus; `dequeue` from a queue; `outbox events` from a store to its relay.
2. **Given** any recording, **When** its edges are read, **Then** every other edge is a push, and no edge's direction changes except as User Story 2 says.
3. **Given** the static site, **When** a diagram is drawn, **Then** pull edges are dashed and push edges solid.

---

### User Story 2 - Slow reads use cache-aside (Priority: P1)

An architect records "reads got slow" and sees the service consult the cache first and the source only on a miss, as cache-aside works.

**Why this priority**: The standard redraws the cache this way; today's cache reads through to its source on its own.

**Independent Test**: Record slow reads (light and read heavy) on the baseline and on imported models in each topology.

**Acceptance Scenarios**:

1. **Given** a model with read models, **When** reads get slow, **Then**, as in the Dyad workbench, each owner's `query` to its read models goes to its store's cache instead (owner to cache `query`), each of those read models keeps the cache filled (read model to cache `fill`, a push), and the cache has no outgoing edges. Reads for decisions (`from [...]`, labelled `read`) stay direct to the read model, because a decision needs current data.
2. **Given** a model with no read models, **When** reads get slow, **Then** cache-aside, as in the Dyad workbench: each writer has `read, fill` to its store's cache, and its `query` and write to the store merge into one edge `<write>, read on miss` (`append, read on miss` or `write, read on miss` by persistence); when read heavy, the writer keeps its write to the store and has `read on miss` to the store's replica instead.
3. **Given** read-heavy slow reads with read models, **When** recorded, **Then** read models project from the replica (a pull) as today.
4. **Given** both latency requirements in either order, **When** recorded, **Then** each writer reads on miss from exactly one source per store, and each owner queries each read model through exactly one cache.

---

### User Story 3 - The outbox relay polls (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a state store that publishes to a bus, **When** drawn, **Then** its relay edge is `outbox events` from the store to the relay, a pull; `publish` from relay to bus stays a push. (Dyad renames it `poll outbox` or `tail log` when a relay choice is written; that arrives with the `primary` statement in #20.)

---

### Edge Cases

- Request-response monoliths: the API calls a triggered worker (`api -[event]-> worker`), a push, unchanged.
- An event store publishing straight to the bus (`publish`) is a push.
- Replication (`replicate`) is a push from the primary.
- A scheduled trigger (from the entry tier) is a push.
- Miss labels (`read on miss`) are the same in both persistences; write labels still follow the persistence (`append` or `write`). This differs from the Dyad workbench, which always says `write`, because archline labels writes by persistence (spec 002).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every edge MUST carry a boolean `pull`; it MUST be true exactly for the edges in User Story 1, scenario 1, and false otherwise.
- **FR-002**: Slow reads MUST be drawn as User Story 2 says, with no outgoing edges from a cache.
- **FR-003**: The relay's first edge MUST be labelled `outbox events` and be a pull.
- **FR-004**: The site MUST draw pull edges dashed.
- **FR-005**: Recordings MUST show the pull flag on each edge, and the PR MUST list the recordings that change beyond the flag, each tied to User Story 2 or 3.
- **FR-006**: Spec 002's Conventions and ADR-0009 MUST be updated to the standard; checks over every recording (repeated names, tracing, data ownership, one cache source) MUST still pass, with the cache check stated for cache-aside.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A check over every recording finds the pull flag set exactly per FR-001.
- **SC-002**: No cache has an outgoing edge in any recording, each writer has at most one `read on miss` source per store, and every cache in front of read models is filled by them.
- **SC-003**: The full test suite and the disclosure check pass in CI.

## Assumptions

- Dyad-only parts of the standard (`stream` into a fan-out, function edges) arrive with the features that introduce them (#20).
- Edge ids keep their form; the pull flag is a new field on edges in the view, not in saved documents.
