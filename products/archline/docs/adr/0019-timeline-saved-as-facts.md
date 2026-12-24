# ADR-0019: The timeline is saved as facts, in format 7

Status: accepted (2026-12-23)

Spec: [specs/009-dyad-engine](../../specs/009-dyad-engine/spec.md)

## Context

Dyad keeps a timeline of changes: each entry holds the lines a change added and removed and what it did to the diagram, computed from the views before and after it.
Those changes depend on the engine that drew both views, so they cannot be derived again later.

## Decision

- `createArchline` records one entry per change through `record` in `src/domain/history.js`; `decide`, `evolve` and `replay` alone record nothing.
- The document is format 7: `encodeDocument` saves `version`, `arch`, `draft`, `positions` and `history`, keeping the last 100 entries; a share link may leave the timeline out.
- `decodeDocument` checks each entry's shape and refuses every other version, including Dyad's 4 and archline's 6, and any unknown field (#246).
- Constitution principle II lists the timeline as a fact (2.0.0).

## Consequences

- Phase 4 of spec 009 saves the model's source in place of its draft, still as version 7, since no release falls between.
