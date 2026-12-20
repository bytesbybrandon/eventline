# Tasks: Flows

**Input**: `specs/054-flows/`
**Tests**: in `products/eventline/test/flows.test.js` and the existing tests named below; paths are under `products/eventline/` unless they start with `specs/`.

## Phase 1: Setup

- [X] T001 Run `npm test` from the root, measure `site/eventline.js` gzip, and run `node scripts/bench.js` on main before changes

## Phase 2: Foundational

- [X] T002 Move `ruleBoxId` from `lib/diagram/board.js` to `lib/model.js` as `Model.ruleBoxId`; board.js reads it there; boards unchanged
- [X] T003 Fixture folder model `test/fixtures/flows/` (`orders.dsl` with context Shop, a named policy, and the multi-line `PlaceOrder` flow with a comment and a trailing comma; `billing.dsl` with context Billing)

## Phase 3: User Story 1 - Name a flow and check it (P1)

- [X] T004 [US1] Tests: grammar (name rule, description, `{` on the next line, trailing comma, comments), parse errors (empty, duplicate, inside a context, `flow from { a }`), every kept old meaning, steps `{ name, kind, context, line }` with step lines, in `test/flows.test.js`
- [X] T005 [US1] `parseFlow` and its `FORMS` entry; the "A statement starts with" message names flow, in `lib/parser.js`; `flows` in `Model`
- [X] T006 [US1] Tests: resolution (commands across blocks, policy-only targets, read models, named policies, unknown, ambiguous by context and by kind) and every FR-005 table cell, FR-019 "nothing triggers", in `test/flows.test.js`
- [X] T007 [US1] `lib/flows.js` (stepIndex, resolveSteps, connect, triggered, flowPaths) with budget blocks; `Model.finalize` requires it lazily when the model has a flow
- [X] T008 [US1] Tests: `flow-step` and `flow-gap` messages, lines, severities, categories, skipped pairs, folder fixture with no finding and with one gap (SC-001), policy-only final step, in `test/flows.test.js`; the two rules in `test/open-catalogue.test.js`'s filter
- [X] T009 [US1] `lib/rules/flows.js`, the two catalogue rules with examples, `flowIssues` and flow statements in `lib/rules/index.js`; `node scripts/build-rules-doc.js`

## Phase 4: User Story 2 - List flows (P1)

- [X] T010 [US2] Tests: `toJSON` flows key only with a flow; `parse` TOON and text table last, steps joined with ` → `, in `test/flows.test.js`
- [X] T011 [US2] `toJSON` in `lib/model.js`; flows table in `lib/commands/parse.js`; `flow` in `lib/keywords.js`; `model.flows` in `statementStarts` in `lib/format.js`

## Phase 5: User Story 3 - The flow diagram (P2)

- [X] T012 [US3] Tests: nodes, groups, sub-labels, arrows only for connections, labels with `short`, `NO_FLOWS`, svg, mermaid and dot render, links both ways with both tooltip forms, `@link to="flow"`, `sourceRanges`, `diagrams` skip line, board renders after requiring `lib/index.js` and in the `site/eventline.js` shim, in `test/flows.test.js`
- [X] T013 [US3] `lib/diagram/flow.js`; `BUILDERS.flow`; `KINDS` and `NAMES`; `SKIPPED`, flow links and ranges in `lib/diagram/links.js`; `runAll` in `lib/commands/diagram.js`; diagram help in `bin/eventline-axi`; `flowPaths` export in `lib/index.js`
- [X] T014 [US3] `test/diagram.test.js` loop excludes `flow`; `test/guarantee.test.js` leaves `flow` out when there is none; the `flows` model in `test/fixtures/guarantee/models.js`; regenerate goldens on purpose and check only FR-020's lines moved

## Phase 6: User Story 4 - Highlight (P3)

- [X] T015 [US4] Tests: the flow picker shows only with flows, lights the paths, survives hover, clears; the flow tab buttons, in `test/playground.test.js`
- [X] T016 [US4] `site/playground.js` (KIND_FILE, can/why, picker, re-apply in clear and paint), `site/playground.css`, `data-kind="flow"` buttons in `site/index.html` and `site/app/index.html`, `site/app/practice-ui.js`

## Phase 7: Polish

- [X] T017 Budget 66,000 in `test/site.test.js`, `PERFORMANCE-STANDARDS.md`, `docs/ARCHITECTURE.md`, `specs/constitution.md` (1.2.0)
- [X] T018 Docs: `docs/LANGUAGE.md` Flows section and `to` list, `docs/ARCHITECTURE.md` module rows, `EVENTLINE-AXI.md`, `PERFORMANCE-STANDARDS.md` audit rows; one sentence per line, no em dashes
- [X] T019 `node scripts/build-site.js`; bundle gzip at most 66,000; bench alternating main and branch; time one flows model
- [X] T020 docs-steward maintain mode refresh of `.documentation/project.json`, `root` set back to `"."`
- [X] T021 `npm test` from the root; PR with release note, bundle sizes, bench tables, golden notes

## Phase 8: Convergence

- [X] T022 Add a test that removes the policy ChargeOrders between checkout and chargeCard from the folder fixture and expects exactly one flow-gap finding at the right line per SC-001 (partial)
