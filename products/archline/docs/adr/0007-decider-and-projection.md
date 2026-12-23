# ADR-0007: Decider core with a projected architecture view

Status: accepted (2026-12-15)

## Context

The MVP reducer mixed deciding and applying, threw plain errors for business rejections, and found nodes by parsing ids such as `api-server-2`.
The mode toggle lived in the browser app and rewrote ids and labels in place, which drifted (mixed labels, lost zones, clients bypassing the load balancer).

## Decision

- The stored document holds facts only: mode, imported eventline draft, recorded requirements, positions.
- `decide(state, command)` returns typed results; `evolve(state, event)` folds events; both are pure.
- `project(doc)` derives the architecture graph: baseline for the mode, then the draft, then each requirement rule in order.
- Nodes carry a `role`; ids are deterministic keys derived from facts.
- Requirement event renames: `architecture-fault-tolerance-required` -> `architecture-faulttolerance-required`, `architecture-availability-target-set` -> `architecture-availabilitytarget-set`, `architecture-traffic-burst-detected` -> `architecture-trafficburst-detected`.
- Document version 2. Version 1 documents are rejected with a clear message; no migration (internal MVP, no users).
- Default-port waiver: see `docs/guardrails/ARCHITECTURE.md`.

## Consequences

- The mode toggle is a re-projection, so it cannot drift.
- Golden scenarios (`test/golden/behavior.json`) pin the projected graph for every requirement, the combined set and the three eventline examples in both modes.
- Eventline has no stable ids, so imported nodes are keyed by namespaced names; a rename in eventline breaks trace identity until eventline offers ids.
