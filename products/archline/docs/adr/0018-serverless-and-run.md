# ADR-0018: The serverless topology and run lines

Status: accepted (2026-12-23)

Spec: [specs/009-dyad-engine](../../specs/009-dyad-engine/spec.md)

## Context

Dyad adds a third topology, serverless, and lets the `.arch` text say what each piece runs on.

## Decision

- `style ... serverless` splits the system like microservices, with functions as the default runtime: each service becomes one function per command (`<service key>/fn/<command>`), and the gateway is scaled by its platform.
- `run <service, unit or worker> on containers|functions { max: n }` makes an exception to the topology's default; choosing the default removes the line.
- Functions are drawn last (`expandFunctions`), so every rule before them still sees one node per service; the step replaces the nodes and edges through `graph.js` (spec 005).

## Consequences

- Serverless counts as a split topology for the bus rule that phase 3 of spec 009 applies (B1).
