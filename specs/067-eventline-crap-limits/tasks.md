# Tasks: Eventline CRAP limits in CI

**Input**: `specs/067-eventline-crap-limits/`
**Tests**: in `test/measure.test.js`, requested by SC-004; written before the code they test.
**Scope**: the gate pull request only; batches B0 to B10 are later pull requests, listed in the spec and plan.

## Phase 1: Setup

- [ ] T001 Record before values: `node scripts/measure.js products/eventline --all --json`, `npm run measure` output in `products/archline` and the root, `npm test` counts, and `node products/eventline/scripts/bundle-sizes.js` gzip sizes

## Phase 2: Foundational (names, shared by every story)

- [ ] T002 Test: `joinMessages` gives a name repeated within a file ` #1`, ` #2` in source order on every occurrence, and leaves unique names alone, in `test/measure.test.js`
- [ ] T003 Add the ordinals in `joinMessages`, and in the ESLint rule name an anonymous function `(anonymous in <nearest named enclosing function>)`, keeping `(anonymous, line N)` when there is none, in `scripts/measure.js`
- [ ] T004 Test: measuring a small fixture package with a nested anonymous callback and two same-named functions gives the data-model.md names, in `test/measure.test.js`

## Phase 3: User Story 1 - A new or worse offender fails CI (P1)

- [ ] T005 [US1] Tests: `parseArgs` reads `--max-crap tier` and rejects other words; tier mode fails a P0 row at 10.1 and passes one at 10.0 and 10.03, passes P1 at 12 and P2 at 20; numeric mode stays exact; an allowed row above its recorded value fails with `over its recorded`; a non-object entry is an error; every message names its limit, in `test/measure.test.js`
- [ ] T006 [US1] Implement tier mode, the rounded comparison, `{ crap, why }` entries and the error and note lines of contracts/measure.md in `parseArgs` and `report` in `scripts/measure.js`; update the header and the budget blocks of the changed functions with measured values

## Phase 4: User Story 2 - A batch lowers or removes its entries (P1)

- [ ] T007 [US2] Tests: an allowed row measured below its recorded value gives `measured X, recorded Y: lower the entry`; an entry whose function is under its limit or gone gives the remove-the-entry note; neither fails, in `test/measure.test.js`
- [ ] T008 [US2] Implement both notes in `report` in `scripts/measure.js`

## Phase 5: User Story 3 - The allow list survives unrelated edits (P2)

- [ ] T009 [US3] Set eventline's `"measure"` script to `node ../../scripts/measure.js . --max-cc 30 --max-crap tier` and write `measure.allow` with the 51 functions from `--json` output, each `{ crap, why: "specs/067 batch Bn (file)" }` per the spec's batch table, in `products/eventline/package.json`
- [ ] T010 [US3] Test: every eventline allow entry has a numeric `crap` and a `why` matching `^specs/067 batch B\d+ \(`, and archline's entries, if any, have the same form, in `test/measure.test.js`
- [ ] T011 [US3] Run quickstart.md steps 1 to 4: the gate passes, a local over-limit function and a lowered recorded value fail it, and a line shift does not; none of it is committed

## Phase 6: CI and docs

- [ ] T012 In the build job of `.github/workflows/ci.yml`, set `node-version: 22.23.3` and replace the step `No function in lib/ above CC 30` with `npm run measure` in `products/eventline`, with a comment naming specs/067
- [ ] T013 Run docs-steward maintain mode for `products/eventline/PERFORMANCE-STANDARDS.md` (the measure row, the CI paragraph, the status row) and the `measure.js` header; send the team lead the plan hash and the exact edits and wait for the owner's approval; set `.documentation/project.json` root back to `.` before committing
- [ ] T014 Run `npm test` from the root and all three measure steps (quickstart step 5); compare archline's and the root's tables with T001; confirm bundle sizes and goldens unchanged; restore any file mode changes before committing
- [ ] T015 Open the pull request; compare the CI measure step's table with the local one and record CI's values in `measure.allow` where they differ; watch CI until green

## Dependencies

- T001 first; T002 before T003; T003 before T004; each test task before its implementation.
- T006 before T008; T009 after T006 and T008; T011 after T009; T012 after T009; T013 after T012; T014 and T015 last.
- Every task touches `scripts/measure.js` or `test/measure.test.js` in sequence, so none is marked `[P]`.

## Strategy

- One pull request, test-first, with no source change under `products/eventline/lib/`, `products/eventline/site/` or `products/archline/`.
- The batches are not tasks here: each becomes its own lane from the spec's table and the plan's "Batch pull requests" steps.
