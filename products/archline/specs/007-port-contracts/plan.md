# Implementation Plan: Shared contract tests for archline's ports

**Branch**: `feat/port-contracts-236` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

Write the three contract suites and the CLI tests first and commit them failing, then add one small document store adapter with two injected backends, and rewire the site and the CLI.

1. `test/contracts/clock.js`, `test/contracts/ids.js`, `test/contracts/document-store.js`: each exports one function, `clockContract(name, make)` and so on, that declares the safety and capability tests for one target.
   They declare tests only inside that function, because `node --test` also runs every file under `test/` as a test file.
2. `test/support/doubles.js`: `fixedClock(at)`, `counterIds(prefix)` and `inMemoryDocumentStore()`, each with a one-line comment naming its limits (FR-005); `inMemoryDocumentStore({ failOn })` makes reads or writes throw for the failure scenario.
   The in-memory store keeps encoded text in a `Map` and goes through the same codec path as the real stores.
3. `test/ports.test.js`: runs the suites over `systemClock` and `fixedClock`, `uuidv7Ids` and `counterIds`, and the web store over a Storage-shaped fake (one that can throw on `getItem`, on `setItem`, or on the property read itself), the file store over `node:fs` in an `os.tmpdir()` folder (a directory at the path for the failing case), and the in-memory store.
   It also holds the wiring check of User Story 2, scenario 8.
4. `test/cli.test.js`: adds the missing-file (`document-missing`) and directory (`storage-unavailable`) tests.
5. Commit steps 1 to 4: the document store, web-denied and CLI tests fail; the clock and id suites pass as characterization tests (FR-009, FR-009a).
6. `src/adapters/document-store.js`: one internal `documentStore({ read, write })` that encodes on save, decodes on load, maps `null` from `read` to `ok(null)`, and turns any backend exception into the storage failure.
   It exports `webDocumentStore(getStorage)` (`read` is `getStorage().getItem(key)`, `write` is `getStorage().setItem(key, text)`) and `fileDocumentStore({ readFileSync, writeFileSync })` (ENOENT reads as `null`, other errors rethrow into the storage failure).
   Both carry P1 budget blocks (FR-011).
7. `src/index.js`: exports `webDocumentStore` and `fileDocumentStore`; no export is removed.
8. `site/app.js`: `const store = webDocumentStore(() => localStorage)`; `loadInitial` calls `store.load(STORAGE_KEY)` and keeps today's notes; `save` calls `store.save(STORAGE_KEY, doc)` and ignores a failure as today.
   Share links, export and import are unchanged.
9. `bin/archline.mjs`: `const store = fileDocumentStore(fs)`; `readDoc(file)` unwraps `store.load(file)` and maps `ok(null)` to `document-missing`.
   The `.dsl` read stays on `fs`.
10. The storage failure uses spec 006's `ServiceError` constructor, never `fail()`; implementation starts after spec 006 merges (FR-004).
11. Docs: the new ADR, the guardrail's Boundaries and Waivers, and the architecture README's adapter line (FR-012).
12. Manual check: open `site/index.html` with `localStorage` stubbed to throw, then with it allowed; note both in the pull request (SC-003).

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later (Node 24.16.0 on the owner's machine).
**Dependencies**: none new.
**Testing**: `node --test` in `products/archline` (194 tests pass at `1906230`), plus the repository's `test/product-boundaries.test.js`.
**Performance**: storage runs once per load and once per render, O(document size) for the codec, as today; it is P1, and no P0 function changes, so the bench is not rerun.

## Constitution Check

| Principle | Result |
|---|---|
| I Pure Decision Core | holds: storage stays in `src/adapters/`, the domain is untouched |
| II Facts In, View Derived | holds: the store saves `encodeDocument` output, facts only |
| III Dependencies Point Inward | holds: the adapter imports the codec (adapters) and results (domain); backends are injected, so `test/dependencies.test.js` passes unchanged |
| IV Typed Rejections | holds: decode rejections stay `BusinessError`; storage failures are returned, typed by spec 006 |
| V Behavior Pinned by Scenarios | holds: recordings unchanged; the new behavior has Given/When/Then tests |
| VI eventline States, archline Adds | unaffected |

## Project Structure

```text
src/adapters/document-store.js (new), src/index.js
site/app.js, bin/archline.mjs
test/contracts/clock.js, test/contracts/ids.js, test/contracts/document-store.js (new)
test/support/doubles.js (new), test/ports.test.js (new), test/cli.test.js
docs/adr/00NN-document-store-and-port-contracts.md (new), docs/adr/README.md, docs/guardrails/ARCHITECTURE.md, docs/architecture/README.md
```

## Dependencies on other work

- Spec 006 (typed errors, #235, branch `feat/typed-errors-235`) supplies `ServiceError`; step 10 waits for it.
- Specs 005 and 006 are drafted in parallel and may also add an ADR; the ADR number is taken at merge time.

## Complexity Tracking

None.
