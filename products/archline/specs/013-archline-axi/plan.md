# Implementation Plan: archline-axi, an agent-ergonomic CLI for archline

**Branch**: `feat/archline-axi` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/013-archline-axi/spec.md`, approved by the team lead on 2026-12-25; this plan was approved on 2026-12-25 with the review's findings folded in.

## Summary

Replace `bin/archline.mjs` with `bin/archline-axi.mjs`, a thin CLI over the existing exports of `src/index.js`, and rename the package `archline` to `archline-axi` everywhere it is named, keeping both import guards working.
No engine code changes, except removing `fileDocumentStore`, which loses its only user.
One pull request, test-first, opened after PRs 306 and 307 merge and `main` is merged in.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later; CI pins Node 22.24.0 for the test job (specs/067), which has `module.registerHooks` (Node 22.15 and later) for SC-002.

**Primary Dependencies**: `eventline-axi` 1.29.0 (`/node` for `load`, `/parser` for `parse`) and `@productline/kernel` 0.1.2, unchanged; no new dependency (`util.parseArgs` from Node).

**Storage**: none; the CLI reads a model and its sidecar and writes only the `export -o` file.

**Testing**: `node --test` (a rewritten `test/cli.test.js`, a new `test/output.test.js`, goldens in `test/fixtures/cli/golden/`), `npm run measure` in `products/archline`, root `npm test`, the app's lint, type check and build locally, its Playwright suite in CI.

**Target Platform**: any OS with Node 22; paths are built with `node:path`.

**Project Type**: CLI plus library in one package, like eventline-axi.

**Performance Goals**: SC-002 (`--version` resolves nothing but its entry; median of 5 runs under 50 ms in a separate CI step); every other command is P1 (under 300 ms end to end, Node start included).

**Constraints**: `src/` unchanged apart from removing `fileDocumentStore`; `bin/` is a composition root; `products/eventline` is never edited; docs one sentence per line, no em dashes; `private` stays `true` and the version is `0.1.0`; the lockfile diff is only the five rename hunks; no file mode changes.

**Scale/Scope**: about 350 lines of `bin/`, a rename across about 25 files, and the docs.

## Constitution Check

- I. Pure decision core: `src/domain/` is not touched.
  Pass.
- II. Facts in, view derived: `export` writes only the facts (`encodeDocument`); nothing derived is saved.
  Pass.
- III. Dependencies point inward: today `bin/` may import only `src/index.js` and the adapters it injects, and the app reaches the engine through the package name `archline`.
  archline-axi's `bin/` also imports its own files and `eventline-axi/node`, reads the model and sidecar files, writes `-o`, and calls `decodeDocument`.
  So principle III is amended, MINOR (2.2.0 to 2.3.0), to allow exactly that and to name the package `archline-axi`; ADR-0024 records the CLI boundary, and the owner rules on the amendment at merge.
  `test/dependencies.test.js` allows `bin` to import `bin` and `eventline-axi/node`, and nothing else new.
  Pass after the amendment.
- IV. Typed errors: every engine rejection stays a result; `bin/` maps results and throws to exit codes by one table (FR-012), and a throw no adapter expected becomes `unexpectedError`, exit 70.
  The sidecar text passes `parseArch` with the model's names, then `decodeDocument`, before any use.
  Pass.
- V. Behavior pinned by scenarios: `test/golden/` is unchanged; the CLI gets Given/When/Then tests for every command and every row of FR-012, and its own goldens under `test/fixtures/cli/golden/`, outside the engine's goldens.
  Pass.
- VI. eventline states, archline adds: the CLI adds no component; pins unchanged.
  Pass.

Re-checked after design: unchanged, all pass once the amendment is made.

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
  test/fixtures/cli/billing.dsl   # copy of specs/068-frontline/examples/billing.dsl
  test/fixtures/cli/billing.arch  # the walkthrough's sidecar, one warning and one info
  test/fixtures/cli/golden/       # the walkthrough's outputs, recorded from the real run
  specs/013-archline-axi/walkthrough.md
  ARCHLINE-AXI.md                 # the user doc
  docs/adr/0024-archline-axi-cli-boundary.md
  package.json                    # name, version, bin
  app/package.json, app/eslint.config.js, app/src/lib/engine.ts, app/src/lib/archline.ts,
  app/src/types/archline.d.ts, app/e2e/save-and-share.spec.ts
products/productline/package.json, src/project/*.js, test/*.test.js
package-lock.json
test/measure.test.js
.github/workflows/ci.yml          # the SC-002 timing step
```

**Structure Decision**: three files in `bin/`, so `--version` loads one small file and `cli.mjs` keeps every function under P1's CC 12.
The CLI fixtures sit in `test/fixtures/cli/`, because `test/workflows.test.js` reads every `.dsl` directly in `test/fixtures/`.

## Design

- **Fast path.** `bin/archline-axi.mjs` imports only `node:fs`; for `--version` or `-v` as the only argument it prints `package.json`'s version and exits, otherwise it awaits `import('./cli.mjs')` and calls `main(process.argv.slice(2))`.
- **Command word.** The first argument that does not start with `-` decides: one of `draft check graph metrics rules export help` is a command; otherwise FR-011 decides between an unknown command (exit 2) and a model path (the home view); no argument is the listing.
- **Arguments.** Once the command is known, `util.parseArgs({ args, options, allowPositionals: true, strict: true })` runs with that command's options (`-f` and `-h` everywhere, `--mode` on `draft`, `-o` on `export`); each `ERR_PARSE_ARGS_*` code maps to its own one-line message and exit 2, with a `help[1]` line naming the command's flags.
  Positional counts, `-f` and `--mode` values, and an `-o` that resolves to the model, a folder model's file or the sidecar are checked next, still before any file is read (FR-009).
- **Loading.** `open(target)`: `load(target)`, `importEventlineDsl(text, { parse, name })`, the sidecar found and prepared, `parseArch(text, archReferences(draft))`, each error mapped by FR-012; a system error counts only when it has `errno` or `syscall`.
  `document(opened)` refuses on a failed gate, then calls `decodeDocument`; a failed decode or `project` after the gate is exit 70.
- **Errors.** One `exitWith(code, message, help)` writes `error: <message>` and an optional `help[N]` block to stderr and sets the exit code; one top-level `catch` turns any other throw into `unexpectedError`, exit 70.
- **Output.** `output.mjs` is `lib/output.js` as an ES module with the same methods and text, except TOON quoting of strings and an absent cell printing as nothing in text too (FR-014); the home view and listing write `counts` as a TOON object and `next_step` as a TOON list (FR-015, FR-016).
- **Rename.** `package.json` `name` `archline-axi`, `version` `0.1.0`, `bin` `{ "archline-axi": "bin/archline-axi.mjs" }`; dependents move to `"archline-axi": "0.1.0"` and `from "archline-axi"`; `app/eslint.config.js` `engineOnly.name` becomes `archline-axi`; `appProblems` refuses `^archline-axi\/`, with its fixtures renamed and a case that a view importing `archline-axi` is refused by the lint rule.
  `npm install` at the root rewrites the lockfile; only the five rename hunks are committed, and file modes are restored.
- **Dependency test.** `bin: ['entry', 'bin']`, packages `node:`, `eventline-axi/parser` and `eventline-axi/node`; the #282 test is retitled to say the app imports eventline only through `eventline-axi/parser` and the CLI through `/parser` and `/node`, and a bare `eventline-axi` stays refused for both.
- **Docs.** `ARCHLINE-AXI.md` (from the approved draft, added to `DOCS` in `test/docs.test.js`), the README's CLI sections, `docs/architecture/README.md` line 15, `docs/guardrails/ARCHITECTURE.md` lines 26 and 39, ADR-0024, dated notes on ADR-0013 and ADR-0021, the constitution's MINOR amendment; then docs-steward in maintain mode, whose plan hash and edits go to the owner through the team lead before it runs.

## Requirement to test map

| Requirement | Test |
|---|---|
| FR-001 | `test/cli.test.js` "FR-001: one package carries the CLI and the library": `name` is `archline-axi`, `main` and `exports["."]` are `src/index.js` |
| FR-002 | the same file, "FR-002": `bin` is `{ "archline-axi": "bin/archline-axi.mjs" }` and `bin/archline.mjs` is gone |
| FR-003 | "FR-003": version `0.1.0` and `private: true` |
| FR-004 | `test/dependencies.test.js`: no app file imports `archline`, every engine import is `archline-axi`, `appProblems` refuses `archline-axi/...`; `app/scripts/check-engine-rule.mjs`, run by the app's `npm run lint`, shows a view importing `archline-axi` is refused; productline's tests import `archline-axi` and pass |
| FR-005 | `test/ports.test.js` has no AC8 case; `test/document-store.test.js` has no `fileDocumentStore`; `src/index.js` does not export it ("FR-005" in `test/cli.test.js`) |
| FR-006 | "FR-006": `-f yaml` exits 2 with the three formats |
| FR-007 | "SC-002": `--version` and `-v` resolve only the entry |
| FR-008 | "FR-008": `--help`, `-h`, `help` and `help draft` exit 0 and list the commands or the command's flags |
| FR-009 | "FR-009": a bad flag on a model that does not parse exits 2, not 1 |
| FR-010 | "FR-010": one case per row: unknown flag, flag not taken by the command, flag with no value, a value on a flag that takes none, missing argument, extra positional, unknown mode, `-o` naming the model, the sidecar, and a folder model's file |
| FR-011 | "FR-011": one case per condition: a known command, an existing path without `.dsl`, a path with a separator, a `.dsl` name that does not exist (74), and an unknown word (2) |
| FR-012 | "FR-012": one case per row; the 70 row through a load hook that makes `decodeDocument` refuse a document the gate passed, an `ERR_*` error with no `errno` while reading and while writing, and a throw from stdout |
| FR-013 | covered by FR-010's cases; `test/dependencies.test.js` refuses any new package |
| FR-014 | `test/output.test.js`: every TOON and text shape, TOON quoting and escapes, empty tables and the absent text cell; every view was decoded with `@toon-format/toon` in the rubric run, outside the repository |
| FR-015, FR-016 | the home view goldens and "FR-016": `null` counts when the gate fails |
| FR-017 | "FR-017": home JSON with `null` counts on a failed gate, and with numbers on a passing one |
| FR-018 | "FR-018": TOON prints the text, JSON prints `{ arch }`, `--mode request-response` |
| FR-019 | the `check` goldens, and "FR-019": exit 1 on an error in each of the three formats |
| FR-020, FR-021 | the `graph` and `metrics` goldens, and their JSON forms |
| FR-022 | "FR-022": one row per `RULES` entry, in order; JSON adds `why` and `fix` |
| FR-023 | "FR-023": stdout in each format, `-o` in TOON and JSON, a write failure exits 74 |
| FR-024 | "FR-024": two runs of `export` give the same bytes, and `C: InvoiceStatus` stops `graph` though `decodeDocument` accepts it |
| SC-001 | goldens in `test/fixtures/cli/golden/`, one per walkthrough block |
| SC-002 | "SC-002" (the gate) in `test/cli.test.js`; the timing is a separate step in `.github/workflows/ci.yml` |
| SC-003 | "SC-003": the home view on `test/fixtures/cli/billing.dsl` and each named command |
| SC-004 | "SC-004": `export` output through `decodeDocument` and `project` equals `graph -f json` |
| SC-005 | the cases above for each rubric item it can test; skill freshness and the 10 ms path are the stated exceptions |
| SC-006 | "SC-006: the packed package runs from an empty folder" |

## Steps

1. Tests first: `test/cli.test.js`, `test/output.test.js` and the guard changes describe every row of the map, and fail.
2. `bin/output.mjs`, `bin/cli.mjs`, `bin/archline-axi.mjs`; delete `bin/archline.mjs`; tests pass.
3. Remove `fileDocumentStore`, the AC8 assertion and its contract case; update `test/dependencies.test.js` and the root `test/measure.test.js`.
4. The rename across the app and productline, the eslint rule, `npm install` at the root, keep only the five lockfile hunks, restore file modes.
5. Record the goldens and the walkthrough from the real run; add the SC-002 timing step to CI.
6. Docs, ADR-0024, the ADR notes and the constitution amendment; docs-steward maintain, stopping for the owner's approval of its plan.
7. Verification: root `npm test`, `npm run measure` in `products/archline`, the rubric cases, `npm pack` from an empty folder, the app's lint, types and build locally; its Playwright suite runs in CI.
8. After PRs 306 and 307 merge: merge `main`, re-record the goldens and walkthrough, open the PR.

## Estimate

About 350 lines of `bin/`, 350 lines of tests, the rename and the docs; one pull request.

## Complexity Tracking

No violation to justify; the principle III change is an amendment, made in the open and ruled on by the owner.
