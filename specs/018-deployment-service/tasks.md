# Tasks: Draw a policy worker as its service in the deployment diagram

**Input**: `specs/018-deployment-service/`
**Tests**: in `test/diagram.test.js` and `test/links.test.js`.
**Build authorization**: the owner approved the plan and authorized the build on 2026-12-14, once tasks and analysis were clean (analysis: 0 critical, 0 high, 0 medium, 1 low).

## Phase 1: Setup

- [ ] T001 Run `npm test` and `node scripts/bench.js` before changes; keep the bench table for the PR

## Phase 2: User Story 1 and 2 - The deployment box (P1, P2)

- [ ] T002 [US1] Tests in `test/diagram.test.js`: for the SC-001 model, each region has one `Billing` box (`api, team payments`, kind `actor`, id `<r>:worker:billing`), one `Nightly` box (`scheduler, runs every 1 days`) and one `sweeper` box (`async worker`, kind `worker`), with today's arrows; `billing`, `Billing`, `BILLING` make one box per region whose id uses the first spelling and whose line equals the containers line; a service with no policy does not appear; Mermaid and DOT carry each label and line (SC-002)
- [ ] T003 [US1] Move the `BUILDERS.deployment` assertion out of the "do not change with a team" test (line 444) and drop "deployment" from its title
- [ ] T004 [US1] Add `regionWorkers(model, workers)` with a budget block in `lib/diagram/system.js`; build it once in `deployment()` as `ctx.workers`; draw it in `regionReaders`; update both budget blocks

## Phase 3: User Story 4 - Links (P2)

- [ ] T005 [US4] Tests in `test/links.test.js` for SC-005: board `policy:Charge` and `pol:BILLING` open containers `service:billing`; `a:worker:billing` opens containers `service:billing`; containers `service:billing` opens context and dataflow; dataflow `service:billing` opens the board and containers; an `@link` on either policy shows on containers and dataflow `service:billing` and `a:worker:billing`; `sourceRanges` gives those boxes both policies' lines; every link lands on a drawn box
- [ ] T006 [US4] Add `serviceIndex(model)` with a budget block and use it from `linkIndex` in `lib/diagram/links.js`
- [ ] T007 [US4] Use it in `BOARD_LINKS` `pol:` and `policy:`, `fromContainers`, `fromDataflow`, `fromDeployment`, and `elements(model, inv, ix)` (with `sourceRanges` building `ix`); update each budget block

## Phase 4: User Story 3 - Docs (P2)

- [ ] T008 [US3] `docs/ACTORS.md` second and third service effects; `EVENTLINE-AXI.md` deployment row (line 82); one sentence per line, no em dashes

## Phase 5: Polish

- [ ] T009 Run `node scripts/build-site.js`, `npm test` and `node scripts/bench.js` after; keep the table for the PR
- [ ] T010 Skip the `docs-steward` refresh of `.documentation/project.json` (owner approval needed, tracked as #97) and say so in the PR

## Dependencies

T002 before T004; T005 before T006 and T007; T004 before T005 (links read the deployment box); T009 last.
