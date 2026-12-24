# ADR-0009: Three style axes and a microservices topology

Status: accepted (2026-12-17), amended 2026-12-17 (spec 002), 2026-12-21 (spec 004) and 2026-12-23 (spec 009)

## Context

ADR-0007 had one style axis, the mode, and request-response implied a database while event-driven implied an event store.
That tied two independent choices together and could not show event-driven systems over a state store, or a backend split into services.

## Decision

- Three independent axes: how components talk (`eda` or `request-response`), what the store keeps (`event-sourced` or `state`), and how the backend is split (`monolith` or `microservices`).
- A monolith gets an event bus only when event-driven over a state store, with an outbox relay so writers never publish directly.
- The bus follows a middle ground (spec 009 FR-009, owner, #227): event-driven split topologies (microservices and serverless) always have one bus, in both persistences, and events between services travel only on it; request-response split topologies have none, and services call each other directly.
- Where a bus exists, event stores publish to it directly and state stores through their outbox relay; with no bus there is no relay (spec 009 FR-010).
- Without a bus, a read model is fed from the stores of the services that record its events; an event nothing in the model records feeds it from no store, and the `event-unrecorded` warning names it (spec 009 B12, a reversible coordinator decision).
- Without a bus, an event nothing in the model records also triggers its worker from no service and is listed on no store, and the same warning names the worker; an event only a policy records is its owner's (spec 009 B12).
- Without a bus, a read model whose model lists no events projects from no store, and the `read-model-unfed` warning names it (spec 009 B14, a reversible coordinator decision).
- Microservices put an API gateway in front of one service per eventline context, else per boundary, each with its own store; commands outside any context or boundary stay in a core service.
- A `group` line puts services on one store.
  A `unit` line groups services deployed together; each keeps its own box and store inside a unit group (spec 009 B3, where Dyad merged them into one service).
- `scale <service or unit> fixed <n>` fixes an instance count from 1 to 1000; `scale`, `run` and `primary` lines naming a unit apply to each member without a line of its own, and ungrouping removes them.
- Each command, policy, recorded event and read model has one owner service (its context's, then the fallbacks in spec 002); the core service exists only when something falls back to it, the gateway routes to it only the commands outside every service, and it writes its store only when it records something (spec 009 B13, spec 002 N3).
- Arrows follow the Dyad workbench standard (owner decision 2026-12-20, spec 004): every edge points from the node that starts it, and an edge started by its head node is a pull, drawn dashed (event triggers from a bus or event store, `project` into a read model, `dequeue`, `outbox events`).
- Slow reads: with read models, owners query a cache the read models fill; with none, cache-aside (`read, fill` to the cache, `<write>, read on miss` to the store, or `read on miss` to its replica when read heavy). A cache has no edges of its own.
- An imported model's actors and services replace the baseline's stand-in client.

## Consequences

- Switching to request-response no longer changes the store or the entry label (`API Server`); persistence is its own choice.
- Requirements are gone (ADR-0016); the `.arch` lines that replaced them, and what each adds, are in `docs/design/archline-extension.md`.
- Every component traces to its style, the imported model, a draft service, a grouping line or another `.arch` line; a test checks it.
