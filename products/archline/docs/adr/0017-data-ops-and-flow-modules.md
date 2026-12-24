# ADR-0017: The arch.data, arch.ops and arch.flow modules

Status: accepted (2026-12-23)

Spec: [specs/009-dyad-engine](../../specs/009-dyad-engine/spec.md)

## Context

Dyad's engine adds three `.arch` modules beside `style` and `deploy`, each owning its statements, rules and the document fields it decides.

## Decision

- `data`: `store` places read models on stores, `primary` sets a service's store (kind, shard, replicas, outbox relay by polling or CDC), `cache` and `cdn` put read models behind a cache engine or the CDN, and `tenancy` says how tenants share the system.
- `ops`: `C:`, `Q:` and `S:` lines give each command, read model and stream its load, response time, consistency (PACELC) and failure options, and `default` covers the rest; the design is sized from these loads.
- `flow`: `workflow` makes a chain of commands across services choreographed or orchestrated, `undo` names each step's compensation, and `dead-letter` limits retries.
- Each module requires the ones before it in `uses`, and a line whose module is off is an error, as in Dyad.
- Each decision is a command with its own slice and scenario file (ADR-0014): 26 commands in all.

## Consequences

- The modules' statements are covered by `test/arch-statements.test.js` and the reference recording of spec 009 Appendix C.
