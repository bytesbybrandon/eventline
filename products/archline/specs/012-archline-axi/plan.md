# Implementation Plan: archline-axi, an agent-ergonomic CLI for archline

**Branch**: `feat/archline-axi` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/012-archline-axi/spec.md`, approved by the team lead on 2026-12-25.

## Summary

Replace `bin/archline.mjs` with `bin/archline-axi.mjs`, a thin CLI over the existing exports of `src/index.js`, and rename the package `archline` to `archline-axi` everywhere it is named.
No engine code changes, except removing `fileDocumentStore`, which loses its only user.
One pull request, test-first, opened after PRs 306 and 307 merge and `main` is merged in.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later (CI uses 24).

**Primary Dependencies**: `eventline-axi` 1.29.0 (`/node` for `load`, `/parser` for `parse`) and `@productline/kernel` 0.1.2, unchanged; no new dependency (`util.parseArgs` from Node).

**Storage**: none; the CLI reads a model and its sidecar and writes only the `export -o` file.

**Testing**: `node --test` (a rewritten `test/cli.test.js`, a new `test/output.test.js`), `npm run measure` in `products/archline`, root `npm test`, the app's lint, type check, build and Playwright suite in CI.

**Target Platform**: any OS with Node 22; paths are built with `node:path`.

**Project Type**: CLI plus library in one package, like eventline-axi.

**Performance Goals**: SC-002 (`--version` imports nothing; median of 5 runs under 50 ms); every other command is P1 (under 300 ms end to end, Node start included).

**Constraints**: `src/` unchanged apart from removing `fileDocumentStore`; `bin/` is a composition root; `products/eventline` is never edited; docs one sentence per line, no em dashes; `private` stays `true` and the version is `0.1.0`.

**Scale/Scope**: about 300 lines of `bin/`, a rename across about 25 files, and the docs.

## Constitution Check

- I. Pure decision core: `src/domain/` is not touched.
  Pass.
- II. Facts in, view derived: `export` writes only the facts (`encodeDocument`); nothing derived is saved.
  Pass.
- III. Dependencies point inward: `bin/` imports only `src/index.js`, its own `bin/` files, `node:` modules, `eventline-axi/node` and `eventline-axi/parser`.
  The principle names the package `archline` for the app's imports, so it is amended to `archline-axi` (PATCH, 2.2.0 to 2.2.1: a name, no rule changes).
  `test/dependencies.test.js` allows `bin` to import `bin` and `eventline-axi/node`.
  Pass after the amendment.
- IV. Typed errors: every engine rejection stays a result; `bin/` maps results and throws to exit codes by one table (FR-012), and a throw no adapter expected becomes `unexpectedError`, exit 70.
  The sidecar text passes `parseArch` with the model's names, then `decodeDocument`, before any use.
  Pass.
- V. Behavior pinned by scenarios: `test/golden/` is unchanged; the CLI gets Given/When/Then tests for every command and every row of FR-012.
  Pass.
- VI. eventline states, archline adds: the CLI adds no component; pins unchanged.
  Pass.

Re-checked after design: unchanged, all pass.

## Project Structure

```text
products/archline/
  bin/
    archline-axi.mjs   # entry: --version fast path, then imports cli.mjs
    cli.mjs            # arguments, loading, the commands, exit codes
    output.mjs         # ESM port of eventline-axi's lib/output.js
  src/adapters/document-store.js  # fileDocumentStore removed
  src/index.js                    # its export removed
  test/cli.test.js                # rewritten for archline-axi
  test/output.test.js             # the encoder's shapes
  test/fixtures/billing.dsl       # copy of specs/068-frontline/examples/billing.dsl
  test/fixtures/billing.arch      # the walkthrough's sidecar, one warning and one info
  ARCHLINE-AXI.md                 # the user doc
  package.json                    # name, version, bin
  app/package.json, app/eslint.config.js, app/src/lib/engine.ts, app/src/lib/archline.ts,
  app/src/types/archline.d.ts, app/e2e/save-and-share.spec.ts
products/productline/package.json, src/project/*.js, test/*.test.js
package-lock.json
test/measure.test.js
```

**Structure Decision**: three files in `bin/`, so `--version` loads one small file and `cli.mjs` keeps every function under P1's CC 12.

## Design

- **Fast path.** `bin/archline-axi.mjs` imports only `node:fs`; for `--version` or `-v` as the only argument it prints `package.json`'s version and exits, otherwise it awaits `import('./cli.mjs')` and calls `main(process.argv.slice(2))`.
- **Arguments.** `util.parseArgs({ strict: false, tokens: true })` gives positionals and option tokens; `cli.mjs` checks each token against the command's own flags (`-f` everywhere, `--mode` on `draft`, `-o` on `export`, `-h` everywhere), so an unknown flag names the command's valid flags; all invocation checks run before any file is read (FR-009).
- **Command or path.** The first positional is a command when it is one of `draft check graph metrics rules export help`; otherwise FR-011 decides between an unknown command (exit 2) and a model path.
- **Loading.** `open(target)`: `load(target)` (errors mapped by FR-012), `importEventlineDsl(text, { parse, name })`, the sidecar found and prepared, `parseArch(text, archReferences(draft))`.
  `document(opened)` refuses on a failed gate, then calls `decodeDocument`; a failed decode after the gate is exit 70.
- **Errors.** One `exitWith(code, message, help)` writes `error: <message>` and an optional `help[N]` block to stderr and sets the exit code; one top-level `catch` turns any other throw into `unexpectedError`, exit 70.
- **Output.** `output.mjs` is `lib/output.js` as an ES module with the same methods and text; the home view and listing write their `counts` and `next_step` blocks by hand as eventline-axi's `printHome` writes `counts` and `help`.
- **Rename.** `package.json` `name` `archline-axi`, `version` `0.1.0`, `bin` `{ "archline-axi": "bin/archline-axi.mjs" }`; dependents move to `"archline-axi": "0.1.0"` and `from "archline-axi"`; `npm install` at the root rewrites the lockfile, and file modes `npm ci` changes are restored before committing.
- **Docs.** `ARCHLINE-AXI.md` (from the approved draft), the README's CLI sections, `docs/architecture/README.md`, `docs/guardrails/ARCHITECTURE.md`, ADR-0013 and ADR-0021 (dated notes), the constitution amendment; then docs-steward in maintain mode, whose plan hash and edits go to the owner through the team lead before it runs.

## Steps

1. Tests first: `test/cli.test.js` and `test/output.test.js` describe every acceptance scenario and FR-012 row, and fail.
2. `bin/output.mjs`, `bin/cli.mjs`, `bin/archline-axi.mjs`; delete `bin/archline.mjs`; tests pass.
3. Remove `fileDocumentStore`, the AC8 assertion and its contract case; update `test/dependencies.test.js` and the root `test/measure.test.js`.
4. The rename across the app and productline, then `npm install` at the root and restore file modes.
5. Docs, constitution and ADR notes; docs-steward maintain with the owner's approval.
6. Verification: root `npm test`, `npm run measure` in `products/archline`, the axi-creator rubric, `npm pack` run from an empty folder, real walkthrough output on the billing model, the app's lint, types and build locally, its Playwright suite in CI.
7. After PRs 306 and 307 merge: merge `main`, re-record the walkthrough, open the PR.

## Estimate

About 300 lines of `bin/`, 250 lines of tests, the rename and the docs; one pull request.

## Complexity Tracking

No violation to justify.
