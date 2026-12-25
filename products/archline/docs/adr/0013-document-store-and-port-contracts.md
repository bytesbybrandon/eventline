# ADR-0013: A document store port, and one contract suite per port

Status: accepted (2026-12-22); amended 2026-12-25 (spec 013, ADR-0024: `fileDocumentStore` is removed with the old CLI, so the CLI parts of this decision no longer apply)

Spec: [specs/007-port-contracts](../../specs/007-port-contracts/spec.md)

## Context

archline had clock and id ports but no suite that every implementation had to pass, and the site read and wrote `localStorage` directly (spec 007, issue #236).
A blocked `localStorage` stopped the site from drawing, and a failed save was swallowed.
The shared architecture guide asks that every port own one behavioral contract suite that every mock, local and real adapter passes.

## Decision

- Saving and loading documents is a port: `load(key)` and `save(key, doc)` return results and never throw.
- `documentStore({ service, read, write })` in `src/adapters/document-store.js` encodes on save and decodes on load, so every store round-trips the saved format.
- `webDocumentStore(getStorage)` serves the site and `fileDocumentStore({ readFileSync, writeFileSync })` serves the CLI; backends are injected, so the adapter imports no Node or browser module.
- Nothing saved under a key loads as `ok(null)`; saved text that does not decode is the codec's `BusinessError`.
- A backend throw is a `ServiceError` (ADR-0012): `storage-full` for a `QuotaExceededError`, `storage-unavailable` otherwise.
- Every port has one contract suite in `test/contracts/`, a safety layer every adapter and double passes and an opt-in capability layer, run over each default adapter and one test double.
- The site shows a storage warning while saves fail and starts from the baseline when storage is blocked.
- The CLI reports a missing or unreadable document as `file-unreadable` (exit 74), as before.
- Caller scope stays waived for the document store: one local user, browser storage and local files.

## Consequences

- A new adapter, hosted storage included, is accepted when it passes its port's contract.
- The site no longer fails to start when storage is blocked.
- The file store's `save` has no production caller yet; it exists so the file store passes the same contract.
