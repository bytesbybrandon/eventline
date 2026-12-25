# Tasks: Eventline CRAP limits in CI

**Input**: `specs/067-eventline-crap-limits/`
**Tests**: in `test/measure.test.js`, requested by SC-004; written before the code they test.
**Scope**: the gate pull request only; batches B0 to B10 are later pull requests, listed in the spec and plan.

## Phase 1: Setup

- [X] T001 Record before values: `node scripts/measure.js products/eventline --all --json`, `npm run measure` output in `products/archline` and the root, `npm test` counts, and `node products/eventline/scripts/bundle-sizes.js` gzip sizes

## Phase 2: Foundational (names, shared by every story)

- [X] T002 Test: `joinMessages` gives a name repeated within a file ` #1`, ` #2` in source order on every occurrence, and leaves unique names alone, in `test/measure.test.js`
- [X] T003 Add the ordinals in `joinMessages`, and in the ESLint rule name an anonymous function `(anonymous in <nearest named enclosing function>)`, keeping `(anonymous, line N)` when there is none, in `scripts/measure.js`
- [X] T004 Test: `nameOf`, moved out of the config string so it runs in-process, gives the data-model.md names for every kind of parent on hand-built ESLint nodes, in `test/measure.test.js`; a real run on eventline gives the same 1,400 names as the reviewer's run (no test spawns ESLint, so `npm test` needs no `npx` download)

## Phase 3: User Story 1 - A new or worse offender fails CI (P1)

- [X] T005 [US1] Tests, replacing the existing `--max-crap` test (`test/measure.test.js` lines 86 to 98, plain-text allow entries) and the `parseArgs` assertions at lines 63 and 64: `parseArgs` reads `--max-crap tier` and rejects other words; tier mode fails a P0 row at 10.1 and passes one at 10.0 and 10.03, passes P1 at 12 and P2 at 20; numeric mode stays exact; an allowed row above its recorded value fails with `over its recorded`; recorded values compare at one decimal in both modes; every error and note names its limit, in `test/measure.test.js`
- [X] T006a [US1] Tests, replacing the allow assertion at `test/measure.test.js` line 29: `packageOf` rejects an `allow` that is not a plain object, and entries that are null, an array, a string, missing `crap`, a string `crap`, or missing `why`
- [X] T006b [US1] Validate the allow list in `packageOf`, in `scripts/measure.js`
- [X] T006 [US1] Implement tier mode, the rounded comparisons, and the error and note lines of contracts/measure.md in `parseArgs` and `report` in `scripts/measure.js`; update the header and the budget blocks of the changed functions with measured values

## Phase 4: User Story 2 - A batch lowers or removes its entries (P1)

- [X] T007 [US2] Tests: an allowed row measured below its recorded value gives `measured X, recorded Y: lower the entry`; an entry whose function is under its limit gives the remove-the-entry note naming its limit, and one matching no function gives the "matches no function" note; neither fails, in `test/measure.test.js`
- [X] T008 [US2] Implement both notes in `report` in `scripts/measure.js`

## Phase 5: User Story 3 - The allow list survives unrelated edits (P2)

- [X] T009 [US3] Set eventline's `"measure"` script to `node ../../scripts/measure.js . --max-cc 30 --max-crap tier` and write `measure.allow` with the 51 functions from `--json` output, each `{ crap, why: "specs/067 batch Bn (file)" }` per the spec's batch table, in `products/eventline/package.json`
- [X] T010 [US3] Test: every eventline allow entry has a `why` matching `^specs/067 batch B\d+ \(`, in `test/measure.test.js`
- [X] T011 [US3] Run quickstart.md steps 1 to 4: the gate passes, a local over-limit function and a lowered recorded value fail it, and a line shift does not; none of it is committed

## Phase 6: CI and docs

- [X] T012 In the build job of `.github/workflows/ci.yml`, set `node-version: 22.24.0` and replace the step `No function in lib/ above CC 30` with `npm run measure` in `products/eventline`, with a comment naming specs/067
- [X] T013 Run docs-steward maintain mode for `products/eventline/PERFORMANCE-STANDARDS.md` (the measure row, the CI paragraph, the status row) and the `measure.js` header; send the team lead the plan hash and the exact edits and wait for the owner's approval; set `.documentation/project.json` root back to `.` before committing
- [X] T014 Run `npm test` from the root and all three measure steps (quickstart step 5); compare archline's and the root's tables with T001; confirm bundle sizes and goldens unchanged; show `git diff --stat origin/main -- products/eventline/lib products/eventline/site products/archline` is empty; restore any file mode changes before committing
- [X] T015 Open the pull request; compare the CI measure step's table with the local one and record CI's values in `measure.allow` where they differ; check archline's top score (`cache`, 29.4 against 30) in CI's archline step; watch CI until green

## Dependencies

- T001 first; T002 before T003; T003 before T004; each test task before its implementation.
- T006 before T008; T009 after T006 and T008; T011 after T009; T012 after T009; T013 after T012; T014 and T015 last.
- Every task touches `scripts/measure.js` or `test/measure.test.js` in sequence, so none is marked `[P]`.

## Strategy

- One pull request, test-first, with no source change under `products/eventline/lib/`, `products/eventline/site/` or `products/archline/`.
- The batches are not tasks here: each becomes its own lane from the spec's table and the plan's "Batch pull requests" steps.
