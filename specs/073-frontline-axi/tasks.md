# Tasks: frontline-axi, an agent-ergonomic CLI for frontline

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [contracts/cli.md](./contracts/cli.md), [data-model.md](./data-model.md)

**Tests**: test-first; each test task fails before its implementation task, except T002, which pins today's engine and passes before any change.

All paths are under `products/frontline/` unless they start at the repository root.

## Phase 1: Pin the engine

- [X] T001 Record the engine goldens: run the old `bin/frontline.mjs` on `billing.dsl`, `billing-front.dsl`, `twitter-pure.dsl`, `twitter-ui.dsl` and `dup.dsl` from a temporary working folder with `--out`, and save the written HTML as `test/golden/engine/<fixture>.html` and stdout without its `wireframe:` line as `test/golden/engine/<fixture>.report.txt` (SC-004)
- [X] T002 `test/engine-golden.test.js`: `frontline()`'s `report` and `html` for each of the five fixtures equal the goldens, with no update path; it passes now; commit T001 and T002 on their own

## Phase 2: Tests first

- [X] T003 [P] `test/engine-golden.test.js`: `otherGaps` of `billing.dsl` is `typed-input` at 19, `actor-without-screen` at 10 and `no-flow` with `null` (FR-005)
- [X] T004 [P] `test/coverage.test.js`: on a model with an accepted error finding, the report and the HTML print `<rule>: <message> (accepted: <reason>) (<file>:<line>)` (FR-005); the existing cases stay
- [X] T005 [P] `test/output.test.js`: archline-axi's encoder cases, and `bin/output.mjs`'s bytes equal `products/archline/bin/output.mjs`'s, read as files; its header names spec 073 C5 (FR-015)
- [X] T006 [P] `test/cli.test.js`, package facts: FR-001 to FR-003, and FR-004's `git grep` patterns and lockfile entry
- [X] T007 [P] `test/cli.test.js`, invocation: FR-006 to FR-012 and every row of FR-013, FR-014's messages, the 70 row through a load hook that makes `frontline()` throw; `draw --help` exits 0 without `-o`; `-o` as `billing.dsl`, `./billing.dsl` and an absolute path exits 2; another existing file is overwritten
- [X] T008 [P] `test/cli.test.js`, output: the listing, home, `screens`, `check`, `draw`, `rules` and help views against `test/golden/cli/` (SC-001, FR-016 to FR-018, FR-017a, FR-021, FR-022, FR-008); their JSON and text forms; `check -f text` equals `test/golden/billing.txt` without its `wireframe:` line, and the same for `billing-front.dsl` (FR-020); twitter-ui's `copy: 0 results`; `dup.dsl`'s blank `line` and exit 1 (FR-019, FR-023)
- [X] T009 [P] `test/cli.test.js`, rubric and success criteria: SC-002 (`--version` and `-v` resolve only the entry), SC-003, SC-003a (an accepted error gives exit 0 and `errors: 0`, `@front.message(nope)` gives exit 1 and `errors: 1`, in all three formats), SC-005, SC-006 (the packed package runs `rules` from an empty folder)
- [X] T010 [P] `test/toon.test.js`: every TOON output of every command on the five fixtures passes the structural checker of `products/eventline/test/toon-output.test.js`'s pattern (SC-007)
- [X] T011 Run the tests and confirm each new case fails for the reason it should

## Phase 3: Engine (FR-005)

- [X] T012 `src/report.js`: `otherGaps(model, screens)` returns `{ id, message, line }`; `findingLine(f, at)` with the accepted marker; `reportText` uses both
- [X] T013 `src/html.js`: `wireframeHtml` uses `otherGaps` entries and `findingLine`; `src/index.js` returns `otherGaps` (T003, T004 pass; T002 still passes; no diff under `test/golden/engine/`)

## Phase 4: User Stories 1 and 2, the CLI core (P1)

- [X] T014 `bin/output.mjs`: byte copy of `products/archline/bin/output.mjs` (T005 passes)
- [X] T015 `bin/cli.mjs`: `commandOf`, `invocation`, `parseArgsMessage`, `guardOut`, `modelOf`, `open`, the `Exit` class, `main` and `runCommand`; the listing, `countsOf`, home view, `findingRows` with the line normalisation and accepted rows, `isError` and `check`
- [X] T016 `bin/frontline-axi.mjs`: the `--version` fast path and the dynamic import of `cli.mjs`; delete `bin/frontline.mjs`

## Phase 5: User Stories 3 and 4 (P2 and P1)

- [X] T017 `screens`, `draw`, `rules` and `helpText` in `bin/cli.mjs` (T006 to T010 pass)

## Phase 6: Package and ripple

- [X] T018 `package.json`: name `frontline-axi`, version `0.1.0`, bin `{ "frontline-axi": "bin/frontline-axi.mjs" }`, no `private`
- [X] T019 `npm install` at the root; keep only the `node_modules/frontline-axi` key and the `products/frontline` entry's name, version and bin in `package-lock.json`; restore file modes
- [X] T020 Record the CLI goldens in `test/golden/cli/` with `UPDATE_GOLDENS=1`; run the strict decode with `@toon-format/toon` 4.4.0 in scratch on every command and fixture and keep its output for the PR

## Phase 7: Release prep

- [X] T021 Root `.github/workflows/publish.yml`: both archline-axi steps run for `frontline-axi` too, with `$PKG` in place of the written name; the smoke copies `"$GITHUB_WORKSPACE/products/frontline/test/fixtures/billing.dsl"` after `cd "$dir"` and runs `frontline-axi check billing.dsl` (FR-024)
- [X] T022 Root `.github/workflows/ci.yml`: the step `frontline-axi --version under 50 ms` in `products/frontline` (FR-025)
- [X] T023 Run T021's steps locally for `frontline-axi@0.1.0` and `archline-axi@0.1.0` in a temp folder with no `node_modules` above it, T022's step, and `actionlint`; keep the output for the PR

## Phase 8: Docs

- [X] T024 `README.md` (this package): install and run with `npx -y frontline-axi`, working once the first manual publish is done; each command and its output; the exit codes; the contributor line names `bin/` (FR-026)
- [X] T025 Root `README.md`: the frontline row names the CLI as the npm package `frontline-axi` (FR-004)
- [X] T026 docs-steward in maintain mode: send its plan hash and exact edits to the team lead for the owner, wait for approval, apply, set `.documentation/project.json`'s root back to `.`

## Phase 9: Verify and deliver

- [X] T027 Root `npm test`; `npm run measure` here, with each function's measured CC against the plan's estimates; `npm pack` from an empty folder
- [X] T028 Merge `main`, resolve conflicts, rerun T027; open the PR to `main` with the goldens explained, the strict decode run, the publish step runs, the owner's release steps and the C5 follow-up; watch CI to green

## Dependencies

- T001 and T002 come before everything else, and T013 before T015 uses `otherGaps`.
- Phase 2 tasks marked [P] touch different files or independent cases and can be written in any order.
- T019 follows T018; T020 follows T017 and T019.
- T026 waits for the owner's approval; T028 waits for T026.

## Phase 10: Convergence

- [X] T029 Run `frontline-axi rules` in the frontline-axi packed-install smoke of `.github/workflows/publish.yml`, beside `check billing.dsl`, per FR-024 (partial)
