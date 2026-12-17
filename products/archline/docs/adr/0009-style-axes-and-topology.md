# ADR-0009: Three style axes and a microservices topology

Status: accepted (2026-12-17)

## Context

ADR-0007 had one style axis, the mode, and request-response implied a database while event-driven implied an event store.
That tied two independent choices together and could not show event-driven systems over a state store, or a backend split into services.

## Decision

- Three independent axes: how components talk (`eda` or `request-response`), what the store keeps (`event-sourced` or `state`), and how the backend is split (`monolith` or `microservices`).
- Event-driven over a state store adds an event bus and, per store, an outbox relay, so writers never publish directly.
- Microservices put an API gateway in front of one service per eventline context, else per boundary, each with its own store; commands outside any context or boundary stay in a core service.
- A `group` line puts services on one store; a `unit` line deploys services as one; `scale <service or unit> fixed <n>` fixes an instance count from 1 to 20.
- An imported model's actors and services replace the baseline's stand-in client.

## Consequences

- Switching to request-response no longer changes the store; persistence is its own choice.
- Requirements add per-store infrastructure (caches, replicas, burst queues) once per store, shared by the services that write to it.
- Every component traces to its style, the imported model, a draft service, a grouping line or a requirement; a test checks it.
