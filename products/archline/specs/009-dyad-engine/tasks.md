# Tasks: Re-adopt the Dyad engine at its latest commit

**Input**: `specs/009-dyad-engine/` (spec.md, plan.md)

Tests come first in every phase: each task that changes behavior is preceded by the test that fails without it.
Paths are under `products/archline/`.

## Phase 0: Record Dyad (PR 1)

- [x] T001 Add `test/support/dyad-api.js`: every command of spec Appendix A, built from an engine entry module passed in
- [x] T002 Add `test/support/dyad-normalize.js`: the recording of spec Appendix C (document facts read from the state's fields, without `version`; nodes with instances, ceiling, load, detail; edges with pull, calls, guards; groups; metrics; timeline without `id` and `at`)
- [x] T003 Add `test/fixtures-1.28/` (every fixture written for eventline 1.28, from Dyad's `src/examples/` where it has the file) and write spec Appendix C in `test/support/dyad-scenarios.js` on them, keeping today's names where they apply and leaving out `req.*`; today's harness and `behavior.json` stay unchanged
- [x] T004 Add `scripts/record-reference.js --engine <dir>` (scratch install of eventline-axi 1.28.1 and `@productline/kernel` 0.1.2 from the npm registry, outside the workspace, run the harness, write JSON)
- [x] T005 Record Dyad at `e073b39` into `test/golden/dyad-e073b39.json`: commit, versions and command in its `meta` field, the recording in its `scenarios` field; record twice and compare
- [x] T006 [P] Add the tests of spec Appendix D (those building in an Appendix B item written to Dyad's behavior first) and ENGINE-CHANGES "Suggested new tests" as `todo` tests naming their phase, importing `src/index.js` as a namespace; run each against Dyad through the script and record that they pass in the PR
- [x] T007 Check every code of spec Appendix A against Dyad with T006's tests; correct the appendix where Dyad differs

## Phase 1: eventline 1.28.1 and packaging (PR 2)

- [x] T008 Re-check the latest releases with `npm view eventline-axi version` and `npm view @productline/kernel version`; update spec FR-020 if they moved
- [x] T009 Point `test/vendor.test.js` at the new pin and the release bundle's SHA-256 (fails), then depend on `eventline-axi` 1.28.1 and `@productline/kernel` 0.1.2 by registry tarball URL and replace `site/vendor/eventline.js` with the bundle at tag `eventline-axi@1.28.1`; add the FR-020 drift check (dependencies, lockfile entries and installed copies are the pinned registry releases)
- [x] T010 [P] Move the files of `test/fixtures-1.28/` over the matching files of `test/fixtures/` and `site/examples/`, then point `test/support/dyad-scenarios.js` and the phase 0 tests at `test/fixtures/`, and delete the folder; re-pin `test/golden/projection-pin.json`; list each change to it and to `behavior.json` in the PR
- [x] T011 [P] Shape `package.json` like `products/eventline/package.json` (FR-024), keeping `private: true`
- [x] T012 [P] Add `site/LICENSE` (AGPL-3.0-only, from `products/eventline/site/app/LICENSE`) and the README exception line

## Phase 2: Adopt (PR 3)

- [x] T013 Confirm #249, #251 and PR #256 have merged or closed; rebase on `main`; ask the owner if one is still open
- [x] T014 Commit Dyad's `src/engine/` at `e073b39` over `src/` unchanged, deleting `src/kernel/`, `src/domain/requirements.js` and the Requirements tests, keeping `src/adapters/document-store.js` and the error constructors; mark the tests the copy breaks `todo` with their step (plan.md phase 2)
- [x] T015 Pin `@productline/kernel` exactly; allow it in the domain in `test/dependencies.test.js` (fails until T016)
- [x] T016 Move `arch/` to `src/domain/arch/`; move `elementKey` to `src/domain/keys.js` and import it from `arch/groupings.js` and `arch/modules/data.js`
- [x] T017 Re-apply spec 006 typed errors to `src/adapters/eventline.js`, `src/adapters/document-codec.js` and `src/features/archline.js`; keep the CLI exit codes
- [x] T018 Re-apply spec 007's document store wiring and contract suites; `test/ports.test.js` passes
- [x] T019 Codec: `DOC_VERSION` 7, `encodeDocument` saving `version`, `arch`, `draft`, `positions`, `history`; #246 and #248's structure; versions 4 and 6 refused in `test/codec.test.js`
- [x] T020 Extend the graph-mutation check in `test/scaling.test.js` to `g.groups` (fails on Dyad's `addZones`; the node and edge check already fails on `expandFunctions` in `domain/compute.js`), then re-apply spec 005's index to `src/domain/graph.js` with `addGroup` and a helper that `expandFunctions` uses
- [x] T021 Leave `test/projection-pin.test.js` `todo` until T029, which re-pins it once on the bench documents of T025 and the harness of T029
- [x] T022 Slice the 26 commands into `src/domain/commands/` with `test/commands/` files per spec 008; `decide` becomes a `Map` dispatcher
- [ ] T023 Split functions until the measure gate of #245 passes; add budget blocks to P0 functions (the gate passes with an empty allow list in PR #260; budget blocks for every P0 function Dyad's code brings follow in the next pull request of phase 2)
- [x] T024 Remove Requirements from `site/app.js`, `site/index.html`, `bin/archline.mjs` (`apply` becomes `edit-arch --state --arch`) and the tests; `test/cli.test.js` covers `edit-arch`
- [x] T025 Rewrite the bench and array-work edit loop per FR-016 in `scripts/bench.js`, `test/support/scaled.js` and `test/scaling.test.js`, with #252's method and PR #256's target; record SC-006 in the PR
- [x] T026 Add `scripts/build-site.js` and `site/vendor/kernel.js` (built from archline's installed registry copy of the kernel, SHA-256 checked), an import map for `@productline/kernel` in `site/index.html`, and a test that a rebuild equals the committed file
- [x] T027 Turn on the Appendix D tests that need no Appendix B item; mark each finding of `test/findings.test.js` per spec Appendix E, leaving B6 items `todo` for phase 3
- [x] T028 Export `RULES` and the names of FR-007 from `src/index.js`
- [x] T029 Rename the Dyad harness to `test/support/scenarios.js`, `new-api.js` and `normalize.js`; re-pin `test/golden/projection-pin.json`; `test/golden.test.js`: archline's recording equals the `scenarios` field of `test/golden/dyad-e073b39.json` byte for byte, and `behavior.json` is replaced by it; no `todo` left but phase 3's B items
- [x] T030 [P] ADRs (numbers at merge): kernel in the domain (supersedes ADR-0010), Requirements removed, `arch.data`, `arch.ops`, `arch.flow`, serverless and `run`, the timeline as facts; index them in `docs/adr/README.md`
- [x] T031 [P] Constitution 2.0.0 (principles II, III, VI and Additional Constraints per FR-026); `docs/guardrails/ARCHITECTURE.md` boundaries and layer rules
- [x] T032 Browser smoke check of the site: import an example, edit the `.arch` text, save, share and reopen

## Phase 3: Owner decisions (PR 4)

- [x] T033 B1: tests for the bus in each of the 12 style combinations (fail), then `usesBus` and the projection steps that depend on it
- [x] T034 B2: tests that relays exist only for state stores with a bus and event stores publish directly (fail), then the relay rule
- [x] T035 B3: tests that a unit keeps each member's box and store and applies `scale`, `run` and `primary` per member, and that `UngroupServices` removes those lines (fail), then the change in `graph.js`, `arch/modules/deploy.js`, `arch/modules/data.js` and the `set-primary` slice
- [x] T036 B4 and B5: tests for `project` labels and persistence write labels (fail), then the labels
- [x] T037 B6: turn on each carried finding test, then fix it
- [x] T038 B7: tests for the two event names (fail), then rename the constants in their slices
- [x] T039 B11: a test that an identical `UpdateModel` records nothing (fail), then the no-op
- [x] T039a B12 (coordinator, 2026-12-23): a test that an event nothing records feeds no read model without a bus and is warned about (fail), then the feed and the `event-unrecorded` rule
- [x] T039b B12 for workers, B13 (spec 002 N3) and B14 (coordinator, 2026-12-23): tests that an event nothing records triggers no worker and is listed on no store without a bus, that the gateway routes to the Core Service only its own commands, and that a read model with no events is warned about (fail), then the changes
- [x] T040 Re-record; the PR lists each recording change with its B item
- [x] T041 [P] Update ADR-0009 for the bus middle ground, relays and units

## Phase 4: Identity and format 7 (PR 5)

- [ ] T042 B8: the tests of ENGINE-CHANGES "Same names in two contexts" (fail), then scoping in `src/adapters/eventline.js`, shown names, `.arch` qualified names and the ambiguity warning
- [ ] T043 B9: tests that a renamed element with an `@id` keeps its node id and position (fail), then `keys.js` per FR-019
- [ ] T044 B10 and #229: codec tests for the `source`-only document, re-translation, a text-only share link, a source that no longer parses and a missing parser (fail), then `decodeDocument(text, { parse })` and `encodeDocument`
- [ ] T045 Inject the parser into decoding in `site/app.js`, `bin/archline.mjs` and the document store wiring; `test/ports.test.js` checks it
- [ ] T046 Re-record; the PR lists each recording change with its B item; confirm SC-003 against `dyad-e073b39.json`
- [ ] T046a Draft facts (spec 002 T002, coordinator, 2026-12-23): turn on the `draft: facts instead of pre-wired edges` test, then the draft keeps facts and the projection derives the edges
- [ ] T047 [P] ADR for format 7, source-only saving and id keys (supersedes the format part of ADR-0008)

## Phase 5: Docs and close (PR 6)

- [ ] T048 [P] Copy `docs/archline-extension.md` to `docs/design/archline-extension.md`, marking planned the parts spec FR-027 lists
- [ ] T049 [P] Update `docs/design/EVENT-MODEL.md`, `docs/architecture/README.md`, `README.md`, `PERFORMANCE-STANDARDS.md` and `docs/project/ENGINE-PORT-PLAN.md`
- [ ] T050 Close #226, #227, #228 and #229 with notes; comment on #230 and #231; update #233
- [ ] T051 Run `docs-steward maintain`

## Dependencies

Phase 0, then 1, then 2 (after the work in flight), then 3, then 4, then 5.
Inside phase 2, T014 to T021 in order; T022 to T029 after T021; T030 and T031 any time after T014.

## Strategy

Six pull requests, one per phase.
The MVP is phases 0 to 2: one engine with Dyad's behavior in archline's structure.
Total 51 tasks.
