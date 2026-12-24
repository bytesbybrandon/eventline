# ADR-0012: Three error kinds and CLI exit codes by kind

Status: accepted (2026-12-22)

Spec: [specs/006-typed-errors](../../specs/006-typed-errors/spec.md)

## Context

archline returned only `BusinessError` results, so a failing adapter was swallowed, thrown raw with a stack trace, or blamed on the user's input (spec 006, issue #235).
The shared architecture guide asks for three kinds: `BusinessError`, `ServiceError` and `UnexpectedError`.

## Decision

- `src/domain/result.js` builds all three; each carries `kind`, `code`, `message` and `details`.
- `ServiceError` also carries `service`, `operation`, `retryable` and `cause`; `retryable` is information only, and nothing retries.
- `UnexpectedError` has `code: 'unexpected'` and the thrown `cause`; it is made only where a `try` already is (the eventline import, the document codec) or at a composition root.
- The decider, `project` and the feature handlers do not catch, so the edit loop is unchanged.
- The CLI exits 1 for `BusinessError`, 74 (`EX_IOERR`) for `ServiceError` and 70 (`EX_SOFTWARE`) for `UnexpectedError`, and prints one line `code: message` on stderr with no stack trace.
- Every Node file-system error in the CLI, a missing file included, is `ServiceError` `file-unreadable`.
- The site shows an `UnexpectedError` for any uncaught error or unhandled rejection, and a missing eventline parser as `ServiceError` `parser-unavailable`.
- Correlation ids and telemetry are waived with the other default ports while archline has no server.

## Consequences

- Agents tell the three kinds apart by exit code alone.
- Spec 007 adds the document store, whose storage failures are `ServiceError`s of this shape.
- A new adapter returns a `ServiceError` for its own failures instead of throwing.
