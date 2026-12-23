# ADR-0010: A local extension kernel until the shared one is published

Status: superseded by ADR-0015 (2026-12-23)

## Context

The `.arch` text is parsed by modules (`style`, `deploy`) that own their statements, rules and results, the shape every productline extension shares.
eventline has a shared kernel package for this (`packages/kernel`, eventline #156), but it is not published to npm yet.

## Decision

- `src/kernel/` holds a small local kernel: `diagnostic`, `hasErrors`, `defineModule` and `defineExtension`.
- It knows nothing about archline, so it can be replaced without touching the modules.
- It throws only for malformed module definitions, which are programmer errors; findings in `.arch` text are diagnostics.

## Consequences

- Issue #6 replaces it with eventline's kernel package once that is published, and this ADR is then superseded.
