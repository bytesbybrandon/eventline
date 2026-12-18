# ADR-0009: Three style axes and a microservices topology

Status: accepted (2026-12-17), amended 2026-12-17 (spec 002)

## Context

ADR-0007 had one style axis, the mode, and request-response implied a database while event-driven implied an event store.
That tied two independent choices together and could not show event-driven systems over a state store, or a backend split into services.

## Decision

- Three independent axes: how components talk (`eda` or `request-response`), what the store keeps (`event-sourced` or `state`), and how the backend is split (`monolith` or `microservices`).
- A monolith gets an event bus only when event-driven over a state store, with an outbox relay so writers never publish directly.
- Microservices always have one event bus, in both modes and both persistences: events between services travel only on it, event stores publish to it directly and state stores through their outbox relay. Request-response changes only how services call each other.
- Microservices put an API gateway in front of one service per eventline context, else per boundary, each with its own store; commands outside any context or boundary stay in a core service.
- A `group` line puts services on one store. A `unit` line groups services deployed together; each keeps its own box and store. `scale <service or unit> fixed <n>` fixes an instance count from 1 to 20; a unit's count applies to each member without its own line.
- Each command, policy, recorded event and read model has one owner service (its context's, then the fallbacks in spec 002); the core service exists only when something falls back to it.
- Requests, commands, queries and reads point from caller to callee; events point from producer to consumer.
- An imported model's actors and services replace the baseline's stand-in client.

## Consequences

- Switching to request-response no longer changes the store or the entry label (`API Server`); persistence is its own choice.
- Requirements add per-store infrastructure (caches, replicas, burst queues) once per store, shared by the services that write to it.
- Every component traces to its style, the imported model, a draft service, a grouping line or a requirement; a test checks it.
