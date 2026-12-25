# Implementation Plan: frontline-axi, an agent-ergonomic CLI for frontline

**Branch**: `feat/frontline-axi` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/073-frontline-axi/spec.md`, approved by the team lead on 2026-12-25 after an independent review (fixes at `f7eef18`).

## Summary

Replace `bin/frontline.mjs` with `bin/frontline-axi.mjs`, `bin/cli.mjs` and `bin/output.mjs`, built as archline-axi's `bin/` is, and rename the package `frontline` to `frontline-axi`.
The engine gains one field, `otherGaps`, after the report and HTML of every fixture are pinned as goldens, so the change is shown to alter no byte.
Release prep rides along: no `private`, version `0.1.0`, the `publish.yml` guard and smoke for a `frontline-axi` tag, a `--version` timing step in CI and an `npx -y` README.
One pull request, test-first.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later; the CI test job pins Node 22.24.0, which has `module.registerHooks` (Node 22.15 and later) for SC-002.

**Primary Dependencies**: `eventline-axi` 1.29.0 (`/parser` for `parse`, the main entry for `check`) and `@productline/kernel` 0.1.2, both unchanged; no new dependency (`util.parseArgs` from Node).

**Storage**: none; the CLI reads one model file and writes only the `draw -o` file.

**Testing**: `node --test` in `products/frontline` (a rewritten `test/cli.test.js`, new `test/output.test.js`, `test/engine-golden.test.js` and `test/toon.test.js`), `npm run measure` in `products/frontline`, root `npm test`; `@toon-format/toon` only in scratch for SC-007.

**Target Platform**: any OS with Node 22; paths built with `node:path`.

**Project Type**: CLI plus library in one package, like archline-axi and eventline-axi.

**Performance Goals**: SC-002 (`--version` resolves only its entry; median of 5 runs under 50 ms in a CI step); every other command P1 (under 300 ms end to end, Node start included).

**Constraints**: `src/` changes only by FR-005; `src/` keeps importing no `node:` module and no `eventline-axi` (`test/front.test.js` "the engine imports neither"); `bin/` is the composition root; `products/eventline` and `products/archline` are not edited; spec 070 and contract 068 files are not edited (073 records what it supersedes); docs one sentence per line, no em dashes; the lockfile diff is only the rename hunks; no file mode changes; no `npm publish`, `npm login` or tag.

**Scale/Scope**: about 300 lines of `bin/` (archline-axi's is 511, with two more commands and a sidecar), about 300 lines of tests, a small `src/report.js` and `src/html.js` change, two workflow edits and two READMEs.

## Constitution Check

`specs/constitution.md` is eventline's; spec 070 applies it to frontline by analogy, and this plan keeps that reading.

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `src/` still imports only the kernel; `otherGaps` is computed from the model and screens it already has; the existing purity test stays and passes | pass |
| II. The Model Is the Only Source of Truth | the CLI prints only what `frontline()` returns; nothing drawn or reported changes (SC-004) | pass |
| III. One Implementation | the CLI and the productline app keep sharing one engine; `bin/` adds no rule or screen logic | pass |
| IV. Performance | no eventline bundle changes; frontline's functions held to CC 12 and their tier's CRAP in CI; `--version` gated by SC-002 | pass |
| V. Generated docs | README edits go through docs-steward in maintain mode, whose plan goes to the owner through the team lead | pass |
| VI. Verified changes | root `npm test`, frontline `npm run measure`, the engine goldens, the strict TOON decode, `npm pack` from an empty folder, the publish steps run locally | pass |

Re-checked after design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/073-frontline-axi/
  spec.md
  plan.md
  research.md
  data-model.md
  quickstart.md
  contracts/cli.md
  checklists/requirements.md
  tasks.md            # next step
```

### Source Code (repository root)

```text
products/frontline/
  bin/
    frontline-axi.mjs      # entry: --version fast path, then imports cli.mjs
    cli.mjs                # arguments, reading, the commands, exit codes
    output.mjs             # copy of products/archline/bin/output.mjs
  bin/frontline.mjs        # removed
  src/report.js            # otherGaps returns { id, message, line }; reportText formats them
  src/html.js              # wireframeHtml formats the same entries
  src/index.js             # frontline() also returns otherGaps
  test/cli.test.js         # rewritten for frontline-axi
  test/output.test.js      # copy of archline-axi's encoder tests
  test/engine-golden.test.js  # SC-004: report and html of every fixture against goldens
  test/toon.test.js        # SC-007: structural TOON check of every command's output
  test/golden/engine/      # <fixture>.report.txt and <fixture>.html, recorded before FR-005
  test/golden/cli/         # TOON goldens for billing.dsl, recorded from the real run
  README.md                # the CLI sections, npx -y frontline-axi
  package.json             # name, version, bin, no private
package-lock.json          # the rename hunks only
README.md                  # the frontline row
.github/workflows/publish.yml  # guard and smoke for frontline-axi
.github/workflows/ci.yml       # frontline-axi --version under 50 ms
.documentation/project.json    # docs-steward refresh, root kept "."
```

**Structure Decision**: archline-axi's three-file `bin/`, so `--version` loads one small file and every `cli.mjs` function stays under CC 12.
The engine goldens sit in their own folder, so `UPDATE_GOLDENS` for the CLI can never rewrite them.

## Design

- **Fast path.** `bin/frontline-axi.mjs` imports only `node:fs`; with `--version` or `-v` as the only argument it prints `package.json`'s version, otherwise it awaits `import('./cli.mjs')` and calls `main(argv)` (archline-axi's file, renamed).
- **Command word.** `commandOf(argv)` as in archline-axi: the first argument that is not a flag or a flag's value (`-f`, `--format`, `-o`, `--out`) decides; `screens check draw rules help` are commands; otherwise FR-011 picks an unknown command (exit 2) or a model path (the home view); no argument is the listing.
- **Arguments.** `invocation()` as in archline-axi: `util.parseArgs` strict with that command's options (`-f` and `-h` everywhere, `-o` only on `draw`), the two `ERR_PARSE_ARGS_*` codes mapped to one-line messages, then positional counts, `-f`'s value, `draw` without `-o`, and the `-o` guard, all before any read (FR-009, FR-010).
- **Guard.** `path.resolve(out) === path.resolve(model)` refuses with exit 2 (FR-010); a `statSync` that says folder refuses with exit 2 (FR-012); a failing `statSync` goes to the read error (74).
- **Reading.** `open(model)`: `fs.readFileSync(model, 'utf8')`, then `frontline(text, { parse, check, file: path.basename(model) })`; a throw with a numeric `line` is exit 1 `parse failed: <model>:<line>: <message>`, a system error (with `errno` or `syscall`) exit 74, anything else is rethrown to `main` as exit 70.
- **Views.** One function per command (`home`, `listing`, `screens`, `check`, `draw`, `rules`, `helpText`), each taking the engine result and the formatter, as archline-axi's do; `check` also returns its exit code (FR-019), computed by `errorsOf(findings)`, the one rule both `counts.errors` and the exit use: `severity === 'error' && !accepted`.
- **Errors.** archline-axi's `Exit` class and one `catch` in `main`: an `Exit` prints `error: <message>` and its `help[N]` list; any other throw prints `error: frontline-axi hit an unexpected error: <message>` and exits 70.
- **Output.** `bin/output.mjs` is a byte copy of archline-axi's, its header comment pointing at spec 073 C5; `next_step` and `help` are TOON lists, `counts` a TOON object; tables are separated by one blank line.
- **Engine change (FR-005).** `otherGaps(model, screens)` returns `[{ id, message, line }]` with no citation; `reportText` and `wireframeHtml` each map an entry to `` `${message} (${at(line)}).` `` when `line` is a number and `` `${message}.` `` otherwise, which reproduces today's sentences; `frontline()` returns the array as `otherGaps`.
  Goldens are recorded first (step 1), so the refactor is proven byte-identical by test, not by reading.
- **Rename.** `package.json` `name` `frontline-axi`, `version` `0.1.0`, `bin` `{ "frontline-axi": "bin/frontline-axi.mjs" }`, `private` removed; `npm install` at the root rewrites the lockfile, only the rename hunks are kept, and file modes are restored.
- **Release prep.** In `publish.yml` both archline-axi steps get `if: env.PKG == 'archline-axi' || env.PKG == 'frontline-axi'` and `$PKG` where the name is written; the smoke step also copies `products/frontline/test/fixtures/billing.dsl` into the temp folder and runs `npx --no-install frontline-axi check billing.dsl` when `$PKG` is `frontline-axi`, checking exit 0 and a `findings[` line.
  `ci.yml` gets archline-axi's timing step with `bin/frontline-axi.mjs` and `working-directory: products/frontline`.
- **Docs.** `products/frontline/README.md`: install and run with `npx -y frontline-axi` (working once the first manual publish is done), each command with its output, the exit codes, and the contributor line naming `bin/` instead of `bin/frontline.mjs`; the root README row names the npm package.
  docs-steward runs in maintain mode; its plan hash and exact edits go to the owner through the team lead before it applies, and `.documentation/project.json`'s root is set back to `.` before the commit.

## Requirement to test map

| Requirement | Test |
|---|---|
| FR-001 | `test/cli.test.js` "FR-001": `name` is `frontline-axi`, `main` and `exports["."]` are `src/index.js` |
| FR-002 | "FR-002": `bin` is `{ "frontline-axi": "bin/frontline-axi.mjs" }` and `bin/frontline.mjs` is gone |
| FR-003 | "FR-003": version `0.1.0`, no `private`, `files` `bin` and `src`, both pins unchanged |
| FR-004 | "FR-004": no tracked file outside `specs/` names the `frontline` package or `bin/frontline.mjs` (a `git grep` over the README row, the lockfile and the frontline README) |
| FR-005 | `test/engine-golden.test.js`: `report` and `html` of all five fixtures equal the goldens; `otherGaps` of billing is the three entries with ids, lines 19, 10 and `null` |
| FR-006 | "FR-006": `-f yaml` exits 2 listing the three formats |
| FR-007 | "SC-002": `--version` and `-v` resolve only the entry |
| FR-008 | "FR-008": `--help`, `-h`, `help` and `help draw` exit 0 with the commands table or the command's usage, does and flags |
| FR-009 | "FR-009": a bad flag on a model that does not parse exits 2 |
| FR-010 | "FR-010": unknown flag, `-o` on `check`, `-f` last, `--help=x`, `draw` without `-o`, `check a.dsl b.dsl`, `-o` as `billing.dsl`, `./billing.dsl` and an absolute path; and `-o` naming another existing file overwrites it |
| FR-011 | "FR-011": a command word, an existing path without `.dsl`, a path with a separator, a missing `.dsl` (74), an unknown word (2) |
| FR-012 | "FR-012": a folder exits 2 with the message and `help[1]` |
| FR-013 | "FR-013": one case per row; 70 through a load hook that makes `frontline()` throw on a model that parsed |
| FR-014 | covered by FR-010's cases; the dependency list in `package.json` is unchanged |
| FR-015 | `test/output.test.js` (archline-axi's cases), `test/toon.test.js`, and the scratch strict decode (SC-007) |
| FR-016 | the home and listing goldens; "FR-016": `help[N]` on stderr after an error is a TOON list |
| FR-017, FR-017a | the home and listing goldens and their JSON forms; `next_step` lines with and without findings; `models: 0 results` |
| FR-018 | the `screens` golden; twitter-ui gives `copy: 0 results`; JSON holds no model objects (`JSON.stringify` succeeds and has no `branches` key) |
| FR-019 | the `check` golden; "FR-019": row order, the `severity` column, exit 1 only on an unaccepted error, in all three formats (SC-003a) |
| FR-020 | "FR-020": `check -f text` equals `test/golden/billing.txt` without its `wireframe:` line, and the same for `billing-front.dsl` |
| FR-021 | "FR-021": `draw` writes the engine golden's HTML bytes, prints `draw` with `wrote` and `screens`, and writes nothing for a model that does not parse |
| FR-022 | "FR-022": five rows in `FRONT.rules` order; JSON adds `why` and `fix` |
| FR-023 | "FR-023": two runs of each command give the same stdout, and two `draw` runs the same bytes |
| FR-024 | the edited steps run locally with `GITHUB_REF_NAME=frontline-axi@0.1.0` and `archline-axi@0.1.0` (the pin guard against the registry, the smoke against a packed tarball), with output in the PR; `actionlint` clean |
| FR-025 | the step runs locally; CI runs it |
| FR-026 | docs-steward verification and the root `npm test` docs checks |
| SC-001 | `test/golden/cli/` goldens, recorded with `UPDATE_GOLDENS=1`, each explained in the PR |
| SC-002 | "SC-002" in `test/cli.test.js`; the timing step in `ci.yml` |
| SC-003, SC-003a | "SC-003" and "SC-003a" in `test/cli.test.js` |
| SC-004 | `test/engine-golden.test.js` and "FR-021" |
| SC-005 | the cases above per rubric item; skill freshness and the 10 ms path are the stated exceptions |
| SC-006 | "SC-006: the packed package runs from an empty folder" |
| SC-007 | `test/toon.test.js` in the repository; the scratch decode with `@toon-format/toon` 4.4.0, recorded in the PR |

## Steps

1. Record the engine goldens from `origin/main`'s engine (`report` with no `out`, and `html`) for all five fixtures, and commit them with `test/engine-golden.test.js`, which passes before any change.
2. Tests first: `test/cli.test.js`, `test/output.test.js` and `test/toon.test.js` describe every row of the map, and fail.
3. FR-005 in `src/report.js`, `src/html.js` and `src/index.js`; the engine goldens still pass.
4. `bin/output.mjs`, `bin/cli.mjs`, `bin/frontline-axi.mjs`; delete `bin/frontline.mjs`; tests pass.
5. The rename: `package.json`, `npm install` at the root, keep only the rename hunks, restore file modes.
6. Record the CLI goldens from the real run; run the strict decode in scratch on every command and fixture.
7. Release prep: `publish.yml`, the `ci.yml` timing step; run both locally and `actionlint`.
8. Docs: the two READMEs; docs-steward maintain, stopping for the owner's approval of its plan.
9. Verification: root `npm test`, `npm run measure` in `products/frontline`, the rubric cases, `npm pack` from an empty folder; then merge `main` and open the PR, with the owner's release steps in its body.

## Owner items (not done here)

- The first manual `npm publish` from `products/frontline`, logged in to npm, and adding the trusted publisher on npmjs.com (`bytesbybrandon/productline`, `publish.yml`, no environment); later versions go out by a `frontline-axi@<version>` tag.
- The docs-steward plan approval.

## Follow-ups

- Share one TOON encoder between archline-axi and frontline-axi (spec 073 C5).

## Estimate

About 300 lines of `bin/`, 300 lines of tests, about 20 lines changed in `src/`, two workflow edits and the docs; one pull request.

## Complexity Tracking

No violation to justify.
