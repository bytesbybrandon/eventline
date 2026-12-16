# Tasks: Check boundary invocation arity against its declaration

**Input**: `specs/040-boundary-arity/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 to SC-003 and FR-007; new ones go in `test/boundary-arity.test.js`.

## Phase 1: Setup

- [X] T001 Record the bench before as medians of three and the gzip bytes of `site/eventline.js` on main (done in plan.md: check 0.50, 1.69 and 11.12 ms; 54,703 bytes)

## Phase 2: User Story 1 - Catch a binding with the wrong number of keys (P1)

- [X] T002 [US1] Tests: the issue's model gives exactly one `boundary-arity` warning with the FR-005 text and exit 0; `in Order(id)` and `in Order(id, t, extra)` give `1 argument` and `3 arguments`; `Cart(id)` bound with two gives `1 key`, in `test/boundary-arity.test.js`
- [X] T003 [US1] Tests: nested `f(id, t)`, `[a, b]`, `"x, y"` and reordered names give no finding; `in Order(id, )` counts 1; extra whitespace does not change the count, in `test/boundary-arity.test.js`
- [X] T004 [US1] Tests: repeated declarations `Order(a)` and `Order(a, b)` accept 1 and 2, report `1 or 2 keys`, and with a third `1, 2 or 3 keys`; `Ghost(x)` gives only `unknown-boundary`; a shared command (#62) is checked per declaration line, in `test/boundary-arity.test.js`
- [X] T005 [US1] Export `splitTop` from `lib/parser.js`
- [X] T006 [US1] Build `boundaryKeys` in `facts()` and pass `f` to `placementIssues`, which answers `unknown-boundary` from the map and adds `boundary-arity` with the FR-005 message, in `lib/rules/core.js`; add `placementIssues`'s budget block and update `check`'s complexity line
- [X] T007 [US1] Add `boundary-arity` to `lib/rules/catalogue.js` after `unknown-boundary`, with the research R5 example pair, and test that bad gives only `boundary-arity` among warn and error findings and good gives none, in `test/boundary-arity.test.js`

## Phase 3: User Story 2 - Keep keyless and matching boundaries valid (P1)

- [X] T008 [US2] Tests: `boundary Global()` with `in Global()` gives no finding and `in Global(id)` gives `1 argument, but Global declares 0 keys`; no example in `examples/` and no docs block gives a `boundary-arity` finding, in `test/boundary-arity.test.js`

## Phase 4: Polish

- [X] T009 Add the binding sentence to "Primitive 4: Boundaries" and the grammar changes of FR-008 to `docs/LANGUAGE.md`
- [X] T010 Run `node scripts/build-rules-doc.js` and `node scripts/build-site.js`, and confirm no golden, example or docs model output changed
- [X] T011 Run `npm test`, the quickstart, `node scripts/bench.js` three times alternating with main, and measure the gzip bytes of `site/eventline.js`
- [ ] T012 Open the PR against main with "Closes #66", both bench tables, the bundle size and the release note, and watch CI

## Dependencies

- T002 to T004 before T005 and T006; T007 after T006; T008 after T006.
- Polish runs last.
