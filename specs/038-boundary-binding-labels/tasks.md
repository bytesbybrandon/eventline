# Tasks: Show each command's boundary binding on the board

**Input**: `specs/038-boundary-binding-labels/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by FR-007 and SC-001 to SC-002; new ones go in `test/boundary-bindings.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` on the branch before any code change, and record the gzip bytes of `site/eventline.js` (done in plan.md: 12.14 ms at 10x, 53,351 bytes)

## Phase 2: User Story 1 - See every binding of a boundary on the board (P1)

- [X] T002 [US1] Tests: the first reproduction model gives one group `bnd:Order` labelled `Order` with the same members as main; `a` has sub-label `state change · in Order(id)` and `b` `state change · in Order(otherId)`; `otherId` appears in SVG, Mermaid and DOT, and no output labels a group `Order(id)`, in `test/boundary-bindings.test.js`
- [X] T003 [US1] Tests: matching bindings (including `Order( id )` against `Order(id)`, and `sorted(a,   b)` against `sorted(a, b)`) leave the board as on main; `sorted(a,b)` and `sorted(a, b)` differ; an undeclared `Ghost(x)` and `Ghost(y)` give group `Ghost`; a `@partition` shard sub-label stays; a `@planned` card reads `planned · in ...`; a repeat never shows a binding (`repeat · planned` for a planned original), in `test/boundary-bindings.test.js`
- [X] T004 [US1] Tests: the binding part is capped at 60 characters with ` | …` counted, cut at a whole binding, keeping a longer first binding whole; links still map the `boundary` line to `bnd:Order`, in `test/boundary-bindings.test.js`
- [X] T005 [US1] Implement the group label in `boundaryGroups` and the `bindingSubs` step after `placeRepeats` in `lib/diagram/board.js`, with doc comments and budget blocks

## Phase 3: User Story 2 - Keep each binding of a repeated command name (P2)

- [X] T006 [US2] Tests: the second reproduction model gives group `Order` and the shared `a` sub-label `state change · in Order(id) | Order(otherId)`; a shared `a` in `Order(id)` then `Payment(id)` sits in `Order(id)` with sub-label `state change · in Order(id) | Payment(id)` while both groups keep their labels, in `test/boundary-bindings.test.js`
- [X] T007 [US2] Implement `bindings` in `commandGroups` through a one-line helper, in `lib/diagram/board.js`

## Phase 4: Polish

- [X] T008 Describe the drawing of differing bindings in "Primitive 4: Boundaries" of `docs/LANGUAGE.md`
- [X] T009 Run `node scripts/build-site.js` and confirm no golden, example or docs model output changed
- [X] T010 Run `npm test`, the quickstart, `node scripts/bench.js`, and measure the gzip bytes of `site/eventline.js`
- [X] T011 Open the PR against main with "Closes #67", both bench tables, the bundle size and the release note, and watch CI

## Dependencies

- T002 to T004 before T005; T006 before T007; T007 before T005's shared-command path is tested.
- Polish runs last.
