# Tasks: frontline plays a flow and draws the full design

**Input**: [spec.md](./spec.md) and [plan.md](./plan.md), approved on 2026-12-25.
Tests come first in each phase and fail before the code is written; `[P]` marks tasks that touch different files.

Every phase is one pull request and ends the same way (E):

- `npm test` at the root and `npm run measure` in `products/frontline`.
- `node scripts/bench.js` and the app's route weights, before and after.
- Budget blocks with measured numbers on each new or changed exported function.
- README and docs edits through docs-steward in maintain mode, its plan hash approved first.
- One review, a short demo plan, and no merge.

## Phase 1: Flow play (FR-001 to FR-007), after pull request 336 is on `main`

- [X] T001 Merge `main`; bench and route weights before.
- [X] T002 `test/fixtures/flows.dsl`: one flow for each edge case of the spec: a policy's step, a service's, a cli command, `@projection`, an unknown name, a name two contexts have, two screens, a suggested screen, and a second flow.
- [X] T003 `test/flows.test.js`: user story 1 on the tool library example, `twitter-ui.dsl` and `billing.dsl`; every case of T002; the key gap of FR-006 with an id, an untyped key and a typed filter; `always` events and a refusing last branch.
- [X] T004 `src/flows.js` with `flowsOf(r)`, and `flowRows` in `src/rows.js`; both exported from `src/index.js`; purity test covers the file.
- [X] T005 `test/cli.test.js`: `play` in the three formats, with no flow, with a name, with an unknown name (exit 2); the home hint only for a model with a flow; `toon.test.js` covers its output.
- [X] T006 `bin/cli.mjs`: `play` and the hint; `help.txt` golden from the real run; README command table.
- [X] T007 `scripts/bench.js`: a `flowsOf` row, with its budget in `PERFORMANCE-STANDARDS.md`.
- [X] T008 The engine goldens show no diff; then E.

## Phase 2: Passing checks (FR-008 to FR-010)

- [X] T009 `test/coverage.test.js`: FR-009 on every fixture and example model; SC-002's three totals; a found name is listed and not counted; a stale one counts.
- [X] T010 `src/coverage.js`: `passed` on the first four items and `found` on the fifth, from the loops that exist.
- [X] T011 `src/rows.js`: `checks` and `checks_passed` in `countsOf`, and `checkRows`.
- [X] T012 `bin/cli.mjs`: the "N of M checks pass" line after the first line, both numbers per check in JSON, `check --all`; `check -f text` byte for byte as before; `home.txt` and `check.txt` goldens from the real run.
- [X] T013 The `publish.yml` smoke commands run locally on the packed package; the app's tests pass unchanged; then E.

## Phase 3: The full design in the plain theme (FR-011 to FR-017, FR-026), after phase 1

- [ ] T014 `test/design.test.js`: labels (FR-012, with `Page` alone and an acronym); states; red marks; every text of a hostile model shown as text; no script and no address in the page; every link has its target.
- [ ] T015 `src/tokens.js` with `PLAIN` only; `src/design.js` with `human`, `statesOf`, `drawScreen`, `drawPage` and `CSS`; the `./design` entry in `package.json`.
- [ ] T016 `bin/cli.mjs`: `design`, its `-o` guards, its result; goldens and README.
- [ ] T017 A Playwright test with the network off and scripts off: every screen, state and stop by click and by keyboard, the back button, axe with no serious finding.
- [ ] T018 The page's size and time at 1, 10 and 50 times; send them to the team lead before cutting anything if the page is large; bench row and budget.
- [ ] T019 A route weight run shows the landing page does not load `src/design.js`; then E.

## Phase 4: The brand (FR-018 to FR-025, FR-041 to FR-045), after phase 3; its release waits for the owner on decision 4

- [ ] T020 `test/tokens.test.js`: the mock's two files; the standard's form; each accepted short form; aliases, a loop, a missing target; `$type` from a group, left out, and wrong; a set name on top, and two; every problem of FR-042 with its message; style-breaking text; a round trip of `writeTokens`.
- [ ] T021 `src/tokens.js`: `readTokens`, `writeTokens` and the contrast rule, from one table of names.
- [ ] T022 `test/design.test.js`: the seven pairs, a faint pair drawn in black or white, a partial file, and the same order of elements with and without tokens.
- [ ] T023 `bin/cli.mjs`: `design --tokens` and `tokens`, with exit 1 on a problem and no overwriting; goldens and README, with no claim about a design tool.
- [ ] T024 Contract 068, decision 4, as the owner answers; axe with each of the mock's two files; then E.

## Phase 5: Layout and links (FR-027 to FR-034), after phase 3

- [ ] T025 `test/front.test.js`: `cards`, `aside`, `opens` and `session`, well and badly formed; a stale screen and a stale parameter under check 5; the new other gaps.
- [ ] T026 `test/screens.test.js`: the row rule on `twitter-ui.dsl` and on a copy of the mock's tool library as a fixture; two lists that could both supply; filters by key type; `openedFrom`; session values not typed.
- [ ] T027 The four entries in the annotation data file of spec 079, `src/front.js`, `src/screens.js`, `src/coverage.js` and `src/report.js`.
- [ ] T028 `src/design.js`: cards, the side column, filters, row buttons, row links and back links.
- [ ] T029 The `twitter-ui.dsl` wireframe golden recorded once by hand, its changed part shown in the pull request; the other goldens show no diff.
- [ ] T030 Contract 068, rule 11, with the mock and the owner's decision to build all of it as the reason; then E.

## Phase 6: Examples (FR-035, FR-036), after phase 3

- [ ] T031 `test/fixtures/examples.dsl` and `test/examples.test.js`: `when` values in a form, one source for rows, a tie between two sources, a computed field left as a bar, prose scenarios ignored, markup in a value shown as text.
- [ ] T032 `src/examples.js`, and its use in `src/design.js` with the scenario named and the page's one sentence; then E.
