# Tasks: Scope names to their context

**Input**: `specs/056-context-names/`
**Tests**: mostly in `products/eventline/test/context-names.test.js`; paths are under `products/eventline/` unless they start with `specs/`.

## Phase 1: Setup

- [X] T001 Run `npm test` from the root, record both bundle sizes, and run `node scripts/bench.js` alternating main and branch, three runs each, before changes

## Phase 2: Foundational

- [X] T002 Tests: `Context.Name` parses at every reference position (`from`, `in`, policy command, `@awaits`, `@append`, flow step) and stays a parse error in a definition, in `test/context-names.test.js` (FR-003)
- [X] T003 `lib/parser.js`: dotted names at reference positions only (FR-003)
- [X] T004 Tests: repeat parse errors for read model, boundary (any keys) and named policy per scope with exact texts and `first`; policy clashes per scope and with events model-wide, in `test/context-names.test.js` (FR-002, FR-012; contracts/messages.md)
- [X] T005 `lib/parser.js`: `repeats(model)` replaces `parse()`'s policy loop (FR-002, FR-012)
- [X] T006 Tests: the resolver's index, box names (bare, qualified, top level keeps bare), resolution order, targets and `matches` non-enumerable on reference objects, `awaitTargets`, read through the kernel read-only view and the board's spread copy, JSON unchanged on every repository model; `lib/index.js` loads and draws the board, in `test/context-names.test.js` (FR-004, FR-004a, FR-005 to FR-007, FR-014)
- [X] T007 `lib/scopes.js` (P0 budget block), called from `Model.finalize`; `Model.box` and `Model.target` in `lib/model.js`; no require of `model.js` or `flows.js` at load (FR-009)
- [X] T008 Rebuild the site and measure both bundles: checkpoint 1 (FR-020)

## Phase 3: User Story 1 - The same name in two contexts is two elements (P1)

- [X] T009 [US1] Tests: ShortUrls board has two read model boxes with qualified ids and labels and `navigateTo` reads Navigation's; system diagrams label qualified; a unique-name model draws as main; `deps` per qualified name and the ambiguity error with qualified labels; listings print box names, in `test/context-names.test.js` (FR-014, FR-015, FR-017, FR-018)
- [X] T010 [US1] `lib/model.js`: event index, `boundaryEvents`, `appendSelect`, `needsImpliedReadModel` read targets
- [X] T011 [US1] `lib/diagram/board.js`, `lib/diagram/system.js` (`boundaryIndex`, labels), `lib/diagram/links.js`: ids and labels through `Model.box`; reads through targets; no arrow when ambiguous; unknown read model keeps its "not declared" box (FR-008)
- [X] T012 [US1] `lib/commands/deps.js` and the listings in `lib/commands/` print box names (FR-017, FR-018)
- [X] T013 [US1] Tests: dots in ids through Mermaid, DOT, a derived link href, `@link(node="view:Shop.Orders")` accepted by `link-target`, and the playground `&n=` lookup, in `test/context-names.test.js` and `test/playground.test.js` (FR-016)

## Phase 4: User Story 2 - Reach another context's element by its qualified name (P1)

- [X] T014 [US2] Tests: `from [Management.ShortUrls]` wires to Management's box; `from [Shop.Orders]` gives no false `from-facts`; `missing-default` does not merge blocks across contexts; `in Shop.Cart(id) @append(Cart)` and `@append(Shop.Cart)` match; two `Cart` boundaries never share events, also through the read-only view; a qualified unknown name falls to the existing check, in `test/context-names.test.js` (FR-007, FR-009)
- [X] T015 [US2] `lib/rules/core.js`: `facts()`, `awaitIssues`, `appendNames`, `splitIssues`, `boundary-arity` read targets; `lib/rules/profile.js` lookups read targets

## Phase 5: User Story 3 - A name that cannot be resolved is reported (P1)

- [X] T016 [US3] Tests: `ambiguous-name`, `unknown-context` and `cross-context-read` with exact texts and lines, profiles (eventmodeling, workshop, slicerm, never core), in `test/context-names.test.js` (FR-010, FR-013)
- [X] T017 [US3] `lib/rules/catalogue.js` entries with short examples; checks in `lib/rules/core.js` and `lib/rules/profile.js`; `boundary-arity` and `id-conflict` text; `node scripts/build-rules-doc.js`; `test/open-catalogue.test.js` line 36 (FR-010, FR-013, FR-019a, FR-019b)
- [X] T018 [US3] Rebuild the site and measure both bundles: checkpoint 2; stop and report if over budget (FR-020)

## Phase 6: User Story 4 - One rule for names, flows included (P2)

- [X] T019 [US4] Tests: ambiguous step reported by `flow-step` only with qualified matches; `Shop.checkout` resolves, labels and highlights `cmd:Shop.checkout`; unknown qualifier; command and read model with one name stay ambiguous; a top-level/context clash step now resolves, in `test/flows.test.js` (FR-011, FR-004)
- [X] T020 [US4] `lib/flows.js` and `lib/rules/flows.js` take resolution from `lib/scopes.js`; `boardBox` uses box names

## Phase 7: Polish

- [X] T021 Folder and format: a repeat across two files maps both lines in the per-file shape; `format` passes it through; tests in `test/context-names.test.js` and the format tests (FR-002)
- [X] T022 Changed tests: `test/stable-ids.test.js` 160 to 161, 165, 167; `test/boundary-arity.test.js` 45, 48; `test/split-choice.test.js` 133 (FR-019a, FR-019b)
- [X] T023 Docs: `docs/LANGUAGE.md` (Contexts, Named policies, Flows, Stable ids line 1075, Primitive 4 line 423, repeated blocks), `EVENTLINE-AXI.md` (`deps`, listings) (FR-019)
- [X] T024 `node scripts/build-site.js`; the built bundle loads and draws the board (test in `test/site.test.js`, module list unchanged); `npm test` from the root (SC-004)
- [X] T025 Bench after, alternating, three runs each; both tables for the PR (FR-021)
- [X] T026 PR to main with release note, changed outputs, changed tests and goldens, bundle sizes at both checkpoints, archline impact and the known folder gap; watch CI
- [X] T027 Demo plan at `demo-51/plan.json` with real output and a board screenshot of both ShortUrls read models

## Phase 8: Convergence

- [X] T028 Bring the P0 bench within 5% of main at 50x, or record an owner decision accepting the cost: parse 50x is 9.22 ms against 7.17 (+29%), check 50x+@board 23.05 against 19.19 (+20%), and 50x-shared board 151 against 63 ms because shared names no longer merge into one box, per SC-003 (contradicts)
  Resolved by owner decision: the parse cost is an approved exception to SC-003, recorded in spec.md; profiling found the resolver's own 0.5 ms plus 0.5 ms of extra garbage collection and no hot spot to fix without changing behaviour; follow-up #208.
- [X] T029 Update FR-020 and SC-003 from 62,000 to the 62,500-byte gzip budget the owner approved for #51, per FR-020 (contradicts)
- [X] T030 Make `deps <file> <Context.Boundary>` report a boundary, or record that boundaries stay out of `deps` as on main, per FR-017 (partial)
