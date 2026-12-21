# Tasks: Remove the physical design annotations and the containers and data flow diagrams

**Input**: `specs/062-remove-physical-design/`
**Tests**: existing suites updated; goldens regenerated on purpose; scratch byte-identical comparison.

## Phase 1: Setup

- [X] T001 Run `npm test`, `node products/eventline/scripts/bench.js` three times, and the scratch drawing baseline before changes

## Phase 2: User Story 1 - The annotations leave the language (P1)

- [X] T002 [US1] Tests: `ANNOTATIONS` holds none of the five names, in `products/eventline/test/annotations-known.test.js`
- [X] T003 [US1] Remove the five names from `products/eventline/lib/keywords.js`
- [X] T004 [US1] Rewrite `products/eventline/examples/*.dsl`, the playground starter text, `site/app/complete.js` and test fixtures without them

## Phase 3: User Story 2 - Nothing reads them (P1)

- [X] T005 [US2] Tests: `boundaries` has no `shardKey`; the board bracket has no "shard by"; deployment has no "by <key>" or "cache ttl", in the existing test files
- [X] T006 [US2] Remove the readers in `lib/commands/boundaries.js`, `lib/diagram/board.js` and `lib/diagram/system.js` (`shardSub`, `regionReaders`, `cacheOf`, `cacheText`)

## Phase 4: User Story 3 - The two diagrams go (P1)

- [X] T007 [US3] Tests: `KINDS` and the CLI help name neither; `diagrams` writes neither; tabs and practice UI hold the remaining kinds; links hold no target into them
- [X] T008 [US3] Remove the kinds from `lib/diagram/kinds.js`, the builders and helpers from `lib/diagram/system.js`, and the links from `lib/diagram/links.js`
- [X] T009 [US3] Remove them from `bin/eventline-axi`, `scripts/build-site.js`, `site/index.html`, `site/app/index.html`, `site/playground.js`, `site/app/practice-ui.js`
- [X] T010 [US3] Retarget `test/fixtures/links-flow.dsl` and `forms.dsl` link targets to kept diagrams; retarget helper tests; delete tests of the removed diagrams

## Phase 5: User Story 4 - The rest draws as it did (P1)

- [X] T011 [US4] Run the scratch drawing comparison; regenerate the guarantee goldens and record each change and its reason

## Phase 6: Polish

- [ ] T012 Update the current docs and `site/index.html` (twitter-pure copy, line count, FAQ); run docs-steward in maintain mode after the team lead approves its plan; regenerate `docs/RULES.md`; sync the docs site
- [X] T013 Run `node products/eventline/scripts/build-site.js`; lower the `site/diagrams.js` budget in `test/site.test.js`, `PERFORMANCE-STANDARDS.md`, `docs/ARCHITECTURE.md` and Principle IV of `specs/constitution.md` (MINOR)
- [ ] T014 Run `npm test`, the bench three times, and the quickstart
- [ ] T015 PR to main with the release note, changed goldens and reasons, bundle sizes before and after, bench tables; watch CI

## Dependencies

T003 before T004; T008 before T009 and T010; T011 after T004 to T010; T012 to T015 last.
