# Implementation Plan: Typed service and unexpected errors

**Branch**: `feat/typed-errors-235` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

1. Tests first, one commit of failing tests before any fix (tasks.md T001 to T005).
2. `src/domain/result.js`: add `serviceError` and `unexpectedError` beside `ok` and `fail`; `fail` stays byte for byte.
3. `src/adapters/eventline.js`: one `try` around `parse` and `translateEventlineModel`; an error with a numeric `line` stays `eventline-dsl-invalid`, anything else is `unexpectedError`.
4. `src/adapters/document-codec.js`: reject non-object requirements as `document-invalid`; wrap the body of `decodeDocument` so a stray throw is `unexpectedError`; narrow `decodeShare`'s `try` to `atob` and `TextDecoder`.
5. `src/adapters/storage.js` (new): `browserDocumentStore(getStorage, key)` with `load()` and `save(doc)` returning results, using `decodeDocument` and `encodeDocument`.
6. `src/index.js`: export the two constructors and the store.
7. `bin/archline.mjs`: a `readText(path)` helper mapping Node system errors to `file-unreadable`; `unwrap` exits by kind (1, 74, 70); the command dispatch moves into one function called inside a top-level `try` that turns any throw into the `unexpected` line, exit 70.
8. `site/app.js` and `site/index.html`: load and save through the store; a storage notice element shown while saves fail and cleared on success; `parser-unavailable` as a `ServiceError`; one `window` `error` listener showing the `UnexpectedError` message.
9. Budget blocks on every function in FR-009.
10. Docs: constitution IV amended (1.1.0 to 1.2.0, MINOR, with its Sync Impact Report), a new ADR (next free number, today 0012) for the storage adapter and exit codes, `docs/guardrails/ARCHITECTURE.md` Patterns and Waivers (correlation id and telemetry waived), `docs/guardrails/TEST-STRATEGY.md`, `docs/architecture/README.md` adapters line.

## Files

| File | Change |
|---|---|
| `src/domain/result.js` | two constructors, budget blocks |
| `src/adapters/eventline.js` | `importEventlineDsl` classification, budget block |
| `src/adapters/document-codec.js` | requirement guard, catch-all, narrower share `try`, budget blocks |
| `src/adapters/storage.js` | new |
| `src/index.js` | exports |
| `bin/archline.mjs` | file reads, exit codes, top-level catch |
| `site/app.js`, `site/index.html` | store wiring, storage notice, parser and window errors |
| `test/result.test.js` | new: shapes of the three kinds |
| `test/adapters.test.js` | eventline and codec cases |
| `test/storage.test.js` | new: the store over a fake storage |
| `test/cli.test.js` | ENOENT, EISDIR, forced unexpected, exit codes |
| `specs/constitution.md`, `docs/adr/00NN-typed-errors.md`, `docs/adr/README.md`, `docs/guardrails/ARCHITECTURE.md`, `docs/guardrails/TEST-STRATEGY.md`, `docs/architecture/README.md` | docs |

## Approach notes

- Unexpected throws are caught only where a `try` already is (the eventline and codec adapters) and at the composition roots (the CLI's top-level catch, the site's window listener).
  `decide`, `evolve`, `project` and `createArchline`'s `handle` are not touched, so the P0 edit loop and its budget are unchanged and no bench tables are needed.
- The forced unexpected CLI test spawns `node --import <data: URL that makes console.log throw a TypeError> bin/archline.mjs baseline`, so no test hook enters the product.
- Storage tests use a fake `{ getItem, setItem }` that throws `new DOMException('full', 'QuotaExceededError')` or a plain `Error`; `DOMException` is a global in Node 22.
- `browserDocumentStore` takes a function returning the storage, so the site passes `() => localStorage` and a throwing property access lands inside the adapter's guard.
- The file read helper lives in `bin/`, because only `bin/` may import `node:fs`.
- The worktree has no `node_modules`; run `npm install` at the worktree root before testing (eventline-axi resolves to the workspace's `products/eventline`).

## Technical Context

JavaScript ES modules, Node 22+; no new dependencies; the document format is unchanged.

## Constitution Check

- I: `result.js` stays pure; the constructors only build values.
- III: the store is an adapter importing only the codec; `bin/` and `site/` still import only `src/index.js`; the dependency test covers it.
- IV: amended to name `ServiceError` and `UnexpectedError`; business rejections unchanged.
- V: goldens unchanged; every new path has a Given/When/Then test.
- Governance: the constitution amendment needs the owner's approval in the pull request.

## Complexity Tracking

None.
