# Feature Specification: Keep projection near-linear

**Feature Directory**: `specs/005-near-linear-projection`

**Created**: 2026-12-22

**Status**: Approved (owner decisions 2026-12-22 in plan.md)

**Input**: User description: "Issue #225 (https://github.com/bytesbybrandon/productline/issues/225): Keep projection near-linear: index nodes and edges."
From 10x to 50x twitter-pure the model grows about 5 times, but projection grows about 10 times in a monolith and 14 times in microservices, and the 50x microservices edit loop takes 148 ms.
The cause is lookups that scan the whole graph inside loops over nodes, edges, stores or requirements, which `PERFORMANCE-STANDARDS.md` forbids on P0 paths.
This feature indexes nodes and edges and removes those scans, with no change to what archline draws.

## Baseline

`node scripts/bench.js` on commit `1906230`, 2026-12-22, median of 15 runs, five requirements recorded.

| Size | Topology | Nodes | Edges | Project | Edit loop |
|---|---|---|---|---|---|
| 10x | monolith | 93 | 140 | 3.8 ms | 4.6 ms |
| 10x | microservices | 263 | 476 | 9.4 ms | 12.5 ms |
| 50x | monolith | 413 | 620 | 38.1 ms | 47.7 ms |
| 50x | microservices | 1263 | 2316 | 132.6 ms | 147.9 ms |

From 10x to 50x, the draft's commands, policies, read models and events grow 5.0 times, and the view's nodes plus edges grow 4.4 times (monolith) and 4.8 times (microservices).
Project grows 10.0 and 14.1 times, the edit loop 10.4 and 11.9 times.
The array work of one `project` (callbacks run by `find`, `some`, `filter`, `every` and `findIndex`, plus the length of the array for each `includes` and `indexOf`) grows 21.0 times (115,808 to 2,433,848) and 23.2 times (567,273 to 13,173,513): about the square of the model growth.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Large models stay interactive (Priority: P1)

An architect editing a large model (50x twitter-pure, 136 kB) sees the architecture change as fast, relative to its size, as on a 10x model, in either topology.

**Why this priority**: The edit loop is the P0 path, and the standards require it to stay close to linear in model size.

**Independent Test**: Run `node scripts/bench.js` three times before and after, and count array callbacks during `project` at 10x and 50x.

**Acceptance Scenarios**:

1. **Given** the 10x and 50x bench documents in either topology, **When** `node scripts/bench.js` runs, **Then** both the 50x project time and the 50x edit-loop time are under 5 times their 10x times, in each of three runs.
2. **Given** the same documents, **When** `project` runs once on each, **Then** its array work, counted as in the Baseline, grows from 10x to 50x by at most 6 times, against 5 times for the model.
3. **Given** the 10x and 50x documents, **When** the bench runs, **Then** the 10x edit loop stays under 50 ms and the 50x edit loop under 250 ms, as today.

---

### User Story 2 - Nothing archline draws changes (Priority: P1)

A user of the library, CLI or site gets exactly the same view, down to the order of nodes and edges, because order decides which node a rule picks, which pull flag a repeated edge keeps, and the site's layout.

**Why this priority**: This is a performance change; constitution principle V requires restructuring to leave the recordings unchanged.

**Independent Test**: Compare the full serialized view of every scenario and every bench document before and after.

**Acceptance Scenarios**:

1. **Given** the 98 recorded scenarios, **When** they run after the change, **Then** `test/golden/behavior.json` is byte for byte unchanged.
2. **Given** every scenario and the 10x and 50x bench documents in both topologies, **When** `JSON.stringify(project(doc))` is computed after the change, with the generated `id` and `at` of each timeline event left out, **Then** it is identical to the string pinned before any code changed, so node and edge order, every other field and the CLI's `view` output are unchanged.
3. **Given** the change, **When** the view is serialized, **Then** it has no new field: no index or cache leaks into the view.

---

### User Story 3 - The graph cannot drift from its index (Priority: P2)

A maintainer adding a requirement rule cannot leave the index stale, because every change to the graph's nodes and edges goes through `src/domain/graph.js`.

**Why this priority**: A stale index would draw a wrong diagram silently; the rule keeps the fix safe for later rules.

**Independent Test**: A static check over `src/domain/`.

**Acceptance Scenarios**:

1. **Given** `src/domain/`, **When** the tests run, **Then** no file other than `graph.js` assigns `g.nodes` or `g.edges` or calls `push`, `splice`, `pop`, `shift` or `unshift` on them, and a violation is reported with its file and line.

---

### Edge Cases

- A repeated edge id keeps its first edge, including its `pull` flag; a repeated node id merges `sourceRefs` and upgrades its kind to `service` exactly as today.
- A node dropped and added again (the core service, API replicas in `scaleApi`) ends where today's arrays put it.
- `one(g, role)` returns the first node of that role in array order, and `apis(g)` sorts by replica, as today.
- A requirement whose rule mutates a node in place (labels, instances, health `meta`) must not change the timeline's `nodesRemoved` labels, which today come from the graph before the rule.
- Empty documents, documents with no draft, and drafts with no services, read models or policies project as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `project` MUST NOT scan the nodes or edges of the graph inside a loop over nodes, edges, stores or requirements; repeated lookups MUST use a `Map` or `Set` built at most once per projection step, in line with the standards' complexity budget.
- **FR-002**: `g.nodes` and `g.edges` MUST stay the source of truth, in today's order; an index MUST NOT appear in the view, in `JSON.stringify(project(doc))` or in the saved document.
- **FR-003**: Every change to `g.nodes` and `g.edges` MUST go through `src/domain/graph.js`, and a test MUST enforce it as User Story 3 says.
- **FR-004**: The full serialized view of every scenario and of the 10x and 50x bench documents in both topologies, without the generated `id` and `at` of timeline events, MUST be pinned before any code changes, and MUST be identical after.
- **FR-005**: A deterministic test MUST count the array work of `project`, as the Baseline defines it, at 10x and 50x in both topologies, and fail when it grows more than 6 times; it MUST fail on today's code before the fix.
- **FR-006**: The bench documents MUST be built by one shared function used by both `scripts/bench.js` and the tests.
- **FR-007**: Every P0 function this change touches MUST carry a budget block in eventline's form, with its Big-O in nodes, edges and requirements.
- **FR-008**: `PERFORMANCE-STANDARDS.md` MUST carry the before and after bench tables in its appendix, and its audit table MUST show the edit loop's new status.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In each of three runs of `node scripts/bench.js` on one machine in one session, the 50x project and edit-loop medians are under 5 times the 10x medians, in both topologies.
- **SC-002**: The array-work test passes, and fails when run against commit `1906230` (21.0 and 23.2 times today).
- **SC-003**: `test/golden/behavior.json` is byte for byte unchanged, and the pinned serialized views match.
- **SC-004**: `npm test` in `products/archline` passes, including `test/dependencies.test.js`, and the root `test/product-boundaries.test.js` passes.
- **SC-005**: The 10x edit loop stays under 50 ms and the 50x edit loop under 250 ms in both topologies.

**Amendment 2026-12-22 (#225)**: SC-001 and User Story 1 scenario 1 now require each 50x/10x median ratio to be at most 1.1 times the model's own growth, counted as the draft's commands, policies, read models and events (5.0 times, so at most 5.5), because the model alone grows 5.0 times and "under 5 times" left no room for linear code.

## Assumptions

- The bench's edit loop is `recordRequirement` plus `project`; `metrics` is left out, as today, because it is one linear pass over the view.
- `decide`, `evolve` and the eventline import are not hot at 50x (`decide` and `evolve` together round to 0 ms; import is 13.6 ms) and are out of scope.
- Timings stay out of `npm test`, as the standards say; the array-work count is the test-time measure.
- No ADR is needed: the change adds no structure, boundary, format or dependency; the graph-mutation rule is a guardrail line in `docs/guardrails/ARCHITECTURE.md` (owner decision Q4 in plan.md).
- A 50x over 10x timing miss caused by noise is reported in the pull request, and the target is not loosened (owner decision Q5).
