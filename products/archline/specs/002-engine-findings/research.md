# Research: Fix the engine correctness findings

## Facts in the draft, edges in the graph

**Decision**: The translation emits facts (who issues what, what each policy reads, calls and records, which context each read model and policy is in), and the graph derives every edge.

**Rationale**: Most findings (F3, F5, F6, F7, Q5, Q6, Q7, Q8) come from the translation pre-wiring edges such as `invoke` and `command` without knowing the topology; deriving them in one place applies the spec's Conventions uniformly.

**Alternatives considered**: Patching each edge rule in place would keep two sources of edges and repeat the ownership logic for both topologies.

## Ownership

**Decision**: One function per kind, `commandOwner`, `policyOwner`, `readModelOwner`, implementing the spec's Conventions in order; in a monolith each returns the API.
Ties use the order elements appear in the model; "most events" counts distinct source events recorded by the candidate service.
The core service is created after ownership is computed, only if some owner resolved to it, or for the microservices baseline.

## Merging issuers and workers

**Decision**: A command issuer whose name matches a policy worker, ignoring case, is drawn as that worker; its commands become calls to their owners.

## Automations

**Decision**: A workerless policy becomes `{ role: 'automation', kind: 'automation' }`, labelled with its name, else `<trigger event> policy`, else `<schedule> policy`; refs are its trigger or schedule plus its name.

## Recorded events

**Decision**: A worker or automation that records events gets one write arrow to its owner's store, labelled `append` or `write` for the persistence, and the events join that store's refs. In microservices every store lists the events its service records, whatever the persistence (Q14). Only an event-driven monolith over a state store keeps today's rule of listing events on the bus.

## Unrecorded events

**Decision**: In microservices, an event no command or policy records is listed only by the bus, and each trigger is drawn once, from the bus to its consumer.

## Arrow direction and query routes

**Decision**: The graph derives every query and read arrow caller to callee: in a monolith, API to read model (`query`); in microservices, gateway to owner and owner to read model (`query`); with a cache, owner to cache (`query`) and cache to read model (`miss/fill`); cross-service `from` reads go reader to owner to read model (`read`). Event flows stay producer to consumer.

## Bus in microservices

**Decision**: `baseline()` adds the bus whenever the topology is microservices (and, as today, for an event-driven monolith over a state store); each service store publishes to it (event store directly with `publish`, state store through its outbox relay).
Consumers (workers, automations) subscribe to the bus; read models project their owner's events from the owner's store or replica and everything else from the bus.

## Units

**Decision**: `deployableUnits()` in `graph.js` is removed: members keep boxes and stores, and a `unit` group lists them. `deploy.js` expands a unit's `scale` line to each member without its own line. Positions saved under `og:<unit>` ids lapse, since those boxes no longer exist.
The one-group-or-unit rule in `groupingConflicts` stays.

## Requirements

**Decision**:
- F1: the health node's `meta.nines` is the maximum recorded.
- Q1: `scaleApi` calls `ensureLoadBalancer` whenever the entry tier ends with more than one instance.
- Q2/Q3: `cacheTargets(g)` returns each store with read models (or every store when the model has none); one cache per target, owner to cache `query`, cache to each read model `miss/fill` (or cache to store when there are no read models); read-heavy adds a replica typed like the store; read models project from it (or, with no read models, the cache fills from it).
- Q10: per store, writers enqueue, one consumer per store writes; writers' direct write arrows to that store are removed.
- F8: autoscaling gets `scale` arrows to the entry tier and traffic-following services; omitted when none.
- Relation labels everywhere come from `RELATIONS[persistence]`.

## Baseline

**Decision**: The baseline adds the writer's write arrow; the monolith entry label is `API Server` in both modes (queue and worker labels stay mode-specific).

## Document format

**Decision**: The saved draft changes shape, so `DOC_VERSION` becomes 6 and ADR-0008 records it; codec tests move to 6. Saving only the source text and re-translating on load would remove the derived draft from saved documents, but needs the parser at decode time; that is left as a follow-up issue.

## Test-first evidence

**Decision**: For each finding group, one commit adds failing assertions to `test/findings.test.js` (marked with the finding id) and the next commit fixes it; recordings are re-recorded once at the end, so intermediate commits may fail only the golden test, which the PR notes.
