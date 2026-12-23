# Implementation Plan: Shared contract tests for archline's ports

**Branch**: `feat/port-contracts-236` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

Write the three contract suites first, commit the document store suite and the wiring check failing, then add one small document store adapter with two injected backends, and rewire the site and the CLI.

1. `test/contracts/clock.js`, `test/contracts/ids.js`, `test/contracts/document-store.js`: each exports one function, `clockContract(name, make)` and so on, that declares the safety and capability tests for one target.
   They declare tests only inside that function, because `node --test` also runs every file under `test/` as a test file.
2. `test/support/doubles.js`: `fixedClock(at)` and `counterIds(prefix)`; `test/support/memory-store.js`: `inMemoryDocumentStore({ readError, writeError })`; each with a one-line comment naming its limits (FR-005).
   The in-memory store is the shared store over a `Map` backend, so it goes through the same codec path as the real stores; `readError` and `writeError` make that side throw.
   It sits in its own file so the clock and id doubles load before the store exists.
3. `test/ports.test.js`: runs the clock and id suites over `systemClock` and `fixedClock`, `uuidv7Ids` and `counterIds`, and holds the wiring check of User Story 2, scenario 8.
4. `test/document-store.test.js`: runs the document store suite over the web store with a Storage-shaped fake (one that can throw on `getItem`, on `setItem`, with a `QuotaExceededError`, or on the property read itself), the file store over `node:fs` in an `os.tmpdir()` folder (a directory at the path for the failing case), and the in-memory store.
   It is a separate file so the missing adapter fails only this file, not the clock and id characterization tests.
5. Commit steps 1 to 4: the document store suite and the wiring check fail; the clock and id suites pass as characterization tests (FR-009, FR-009a).
6. `src/adapters/document-store.js`: one `documentStore({ service, read, write })` that encodes on save, decodes on load, maps `null` from `read` to `ok(null)`, and turns any backend throw into `serviceError` (`storage-full` for a `QuotaExceededError`, `storage-unavailable` otherwise).
   It exports `webDocumentStore(getStorage)` (`service: 'storage'`) and `fileDocumentStore({ readFileSync, writeFileSync })` (`service: 'file-system'`; ENOENT reads as `null`).
   Each carries a P1 budget block: complexity counted by hand, branch coverage from `node --test --experimental-test-coverage --test-reporter=lcov` (FR-011).
7. `src/index.js`: exports `documentStore`, `webDocumentStore` and `fileDocumentStore`; no export is removed.
8. `site/app.js`: `const store = webDocumentStore(() => localStorage)`; `loadInitial` calls `store.load(STORAGE_KEY)`, keeps today's notes for a decoded or rejected document, and on a storage failure starts from the baseline with the load warning; `save` calls `store.save(STORAGE_KEY, doc)` and sets or clears `#storage-warning` (spec, Storage warning).
   `site/index.html` gains the `#storage-warning` line.
   Share links, export and import are unchanged.
9. `bin/archline.mjs`: `const store = fileDocumentStore(fs)`; `readDoc(file)` maps `ok(null)` and any store `ServiceError` to spec 006's `file-unreadable` (`cannot read <path>: <system code>`), so `test/cli.test.js` passes unedited (FR-009b).
   `bin/` no longer imports `decodeDocument`; the `.dsl` read stays on `fs`.
10. Docs: ADR-0013 for the document store and port contracts, the guardrail's Boundaries, Patterns and Waivers, and the architecture README's adapter line (FR-012).
11. Browser check with Playwright: serve `products/archline`, open `site/index.html` with storage allowed, blocked (a throwing `localStorage` getter) and full (`setItem` throwing `QuotaExceededError`); note the result in the pull request (SC-003).

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later (Node 24.16.0 on the owner's machine).
**Dependencies**: none new; Playwright is already a root dev dependency, used only for the manual check.
**Testing**: `node --test` in `products/archline` (209 tests pass after spec 006), plus the repository's `test/product-boundaries.test.js`.
**Performance**: storage runs once per load and once per render, O(document size) for the codec, as today; it is P1, and no P0 function changes, so the bench is not rerun.

## Constitution Check

| Principle | Result |
|---|---|
| I Pure Decision Core | holds: storage stays in `src/adapters/`, the domain is untouched |
| II Facts In, View Derived | holds: the store saves `encodeDocument` output, facts only |
| III Dependencies Point Inward | holds: the adapter imports the codec (adapters) and results (domain); backends are injected, so `test/dependencies.test.js` passes unchanged |
| IV Typed Errors | holds: decode rejections stay `BusinessError`; storage failures are `ServiceError` from spec 006's `serviceError`; no amendment needed (constitution 1.2.0) |
| V Behavior Pinned by Scenarios | holds: recordings unchanged; the new behavior has Given/When/Then tests |
| VI eventline States, archline Adds | unaffected |

## Project Structure

```text
src/adapters/document-store.js (new), src/index.js
site/app.js, site/index.html, bin/archline.mjs
test/contracts/clock.js, test/contracts/ids.js, test/contracts/document-store.js (new)
test/support/doubles.js, test/support/memory-store.js, test/ports.test.js, test/document-store.test.js (new); test/adapters.test.js (the UUIDv7 test moves into the id contract)
docs/adr/0013-document-store-and-port-contracts.md (new), docs/adr/README.md, docs/guardrails/ARCHITECTURE.md, docs/architecture/README.md
```

## Dependencies on other work

- Spec 006 (typed errors, #235) merged as PR #238 and supplies `serviceError`, the exit codes and `file-unreadable`.
- Spec 005 may also add an ADR; this one is ADR-0013 until merge.

## Complexity Tracking

None.
