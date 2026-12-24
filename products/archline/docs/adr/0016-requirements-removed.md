# ADR-0016: Requirements are removed; the .arch text holds every choice

Status: accepted (2026-12-23)

Spec: [specs/009-dyad-engine](../../specs/009-dyad-engine/spec.md)

## Context

archline recorded non-functional requirements as events (`RecordRequirement`, `architecture-users-grown` and the rest) beside the `.arch` text.
Dyad removed them: loads, targets, zones, caches and failure handling are `.arch` lines, which say what the architect chose rather than a cause the engine interprets.
Two places to state the same choice drifted, and the requirement catalogue duplicated rules the `.arch` modules now own.

## Decision

- `src/domain/requirements.js`, the `RecordRequirement` command, `REQUIREMENTS`, `requirementNames`, the `requirement-*` codes and the document's `requirements` are gone, as in Dyad.
- The site's requirement panel becomes an `.arch` text panel, and the CLI's `apply` becomes `edit-arch --state <doc.json> --arch <file.arch>`, which runs `EditArch`.
- Spec 002 findings about requirements (F1, F8, Q1, Q2, Q3, Q10 and N1) went with them (spec 009 Appendix E).

## Consequences

- Documents that hold requirements are refused by the version gate (format 7); nothing is upgraded, since archline is unreleased.
- The bench and the array-work test use an edit loop that sets a load on one command (FR-016).
