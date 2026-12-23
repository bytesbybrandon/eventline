# Implementation Plan: Typed service and unexpected errors

**Branch**: `feat/typed-errors-235` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

1. Tests first, one commit of failing tests before any fix (tasks.md T001 to T004).
2. `src/domain/result.js`: add `serviceError` and `unexpectedError` beside `ok` and `fail`; `fail` stays byte for byte.
3. `src/adapters/eventline.js`: one `try` around `parse` and `translateEventlineModel`; an error with a numeric `line` stays `eventline-dsl-invalid`, anything else is `unexpectedError`.
4. `src/adapters/document-codec.js`: reject non-object requirements as `document-invalid`; wrap the body of `decodeDocument` so a stray throw is `unexpectedError`; narrow `decodeShare`'s `try` to `atob` and `TextDecoder`.
5. No storage adapter: the document store is spec 007's (`src/adapters/document-store.js`).
6. `src/index.js`: export the two constructors.
7. `bin/archline.mjs`: a `readText(path)` helper mapping Node system errors to `file-unreadable`; `unwrap` exits by kind (1, 74, 70); the command dispatch moves into one function called inside a top-level `try` that turns any throw into the `unexpected` line, exit 70.
8. `site/app.js`: `parser-unavailable` as a `ServiceError`; `window` `error` and `unhandledrejection` listeners, registered before the first load, showing the `UnexpectedError` message in the status line.
9. Budget blocks on every function in FR-009: CC counted by hand, branch coverage from `node --test --experimental-test-coverage --test-reporter=lcov`, each labelled.
10. Docs: constitution IV amended (1.1.0 to 1.2.0, MINOR, with its Sync Impact Report), a new ADR numbered ADR-0012 (assigned at merge) for the three kinds and the exit codes, `docs/guardrails/ARCHITECTURE.md` Patterns and Waivers (the default-ports waiver extended to correlation ids and telemetry), `docs/guardrails/TEST-STRATEGY.md`, `docs/architecture/README.md` adapters line.

## Files

| File | Change |
|---|---|
| `src/domain/result.js` | two constructors, budget blocks |
| `src/adapters/eventline.js` | `importEventlineDsl` classification, budget block |
| `src/adapters/document-codec.js` | requirement guard, catch-all, narrower share `try`, budget blocks |
| `src/index.js` | exports |
| `bin/archline.mjs` | file reads, exit codes, top-level catch |
| `site/app.js` | parser and window errors |
| `test/result.test.js` | new: shapes of the three kinds |
| `test/adapters.test.js` | eventline cases |
| `test/codec.test.js` | codec cases |
| `test/cli.test.js` | ENOENT, EISDIR, forced unexpected, exit codes |
| `specs/constitution.md`, `docs/adr/0012-typed-errors.md`, `docs/adr/README.md`, `docs/guardrails/ARCHITECTURE.md`, `docs/guardrails/TEST-STRATEGY.md`, `docs/architecture/README.md` | docs |

## Approach notes

- Unexpected throws are caught only where a `try` already is (the eventline and codec adapters) and at the composition roots (the CLI's top-level catch, the site's window listeners).
  `decide`, `evolve`, `project` and `createArchline`'s `handle` are not touched, so the P0 edit loop and its budget are unchanged and no bench tables are needed.
- The forced unexpected CLI test spawns `node --import <data: URL that makes console.log throw a TypeError> bin/archline.mjs baseline`, so no test hook enters the product.
- The site check runs the page in Playwright (a root dev dependency) over a local static server; there is no site test harness in `npm test`.
- The file read helper lives in `bin/`, because only `bin/` may import `node:fs`.
- The worktree has no `node_modules`; run `npm install` at the worktree root before testing (eventline-axi resolves to the workspace's `products/eventline`).

## Technical Context

JavaScript ES modules, Node 22+; no new dependencies; the document format is unchanged.

## Constitution Check

- I: `result.js` stays pure; the constructors only build values.
- III: no new module; `bin/` and `site/` still import only `src/index.js`; the dependency test covers it.
- IV: amended to name `ServiceError` and `UnexpectedError`; business rejections unchanged.
- V: goldens unchanged; every new path has a Given/When/Then test.
- Governance: the constitution amendment (1.2.0) ships in the implementation pull request, as the owner decided.

## Complexity Tracking

None.
