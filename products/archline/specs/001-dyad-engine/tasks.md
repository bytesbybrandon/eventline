# Tasks: Adopt the Dyad engine

**Input**: `specs/001-dyad-engine/` (spec, plan, research, data-model, contracts/library.md)

Tests are included: the spec requires recordings and a test per refusal code.

## Phase 1: Setup

- [X] T001 Pin `eventline-axi` to exactly 1.22.0 in `package.json` and `package-lock.json`; replace `site/vendor/eventline.js` with `products/eventline/site/eventline.js` from eventline commit `182f928`
- [X] T002 Add `test/vendor.test.js`: every fixture parses identically through the vendored bundle and the package (Maps and Sets serialized)
- [X] T003 Add fixtures `test/fixtures/contexts.dsl` (three contexts), `contexts-shrunk.dsl` (one context removed) and `keywords.dsl` (`view`, `readmodel`, and `readmodel from [...]` as a policy)

## Phase 2: Foundational

- [X] T004 Copy `src/engine/` from `bytesbybrandon/archline-dyad` at `595118e` over `src/` unchanged, in its own commit
- [X] T005 Extend `test/support/normalize.js` to the Recording in data-model.md (`Recording.view`: role, kind, label, instances always, trace refs; timeline event names) and add `Recording.document`
- [X] T006 Extend `test/support/new-api.js` with every command of spec Appendix A

## Phase 3: User Story 1 - One engine (P1)

- [X] T007 [US1] Add `encodeDocument` to `src/adapters/document-codec.js` (data-model.md `Saved document` fields only) and export it from `src/index.js`
- [X] T008 [US1] `UpdateModel` records nothing when `source.name` and `source.text` equal the current draft's, in `src/domain/decider.js`
- [X] T009 [US1] Remove `normalizeDsl` from `src/adapters/eventline.js`; test `keywords.dsl` imports its `readmodel from [...]` policy's worker in `test/adapters.test.js`

## Phase 4: User Story 2 - Behavior pinned (P1)

- [X] T010 [US2] Write spec Appendix C as scenarios in `test/support/scenarios.js`, keeping the 36 earlier names where they still apply
- [X] T011 [US2] Record `test/golden/behavior.json`; `test/golden.test.js` also records twice and compares (SC-001), and checks every node traces to its style, the draft, a draft microservice, a `group` or `unit` line, or a requirement
- [X] T012 [US2] Run the one-off comparison (scratchpad only): the workbench at `595118e` with eventline 1.21.0 and 1.22.0, and the old `behavior.json`; fix each bug found in its own commit or list it for the owner to defer

## Phase 5: User Story 3 - Only current documents open (P1)

- [X] T013 [US3] In `src/adapters/document-codec.js` delete `fromV2`, `checkV3`, `toV4`; delete `printArch` from `src/arch/edit.js`; set `DOC_VERSION = 5` (data-model.md `Saved document.version`); refuse unknown top-level fields
- [X] T014 [US3] `test/codec.test.js`: a current document round-trips through `encodeDocument` and `decodeDocument` as the same recording; versions 2 and 4 are `document-version-unsupported`; not JSON is `document-unreadable`; broken `.arch` text is `document-invalid` with its line; share links behave the same

## Phase 6: User Story 4 - Every refusal visible (P2)

- [X] T015 [US4] `test/decider.test.js`: each command and refusal code of spec Appendix A, with no event recorded; each no-op command records nothing
- [X] T016 [P] [US4] `test/arch.test.js`: `.arch` diagnostics for each statement and module rule; each UI edit (`setStyle`, `addGrouping`, `removeGrouping`, `setScale`, `removeScale`, `clearDeployment`) round-trips through `parseArch` and keeps comments

## Phase 7: User Story 5 - Browser matches library (P2)

- [X] T017 [US5] Covered by T001 and T002; add a check that a bundle from another release fails the parity test (run once against the old bundle, recorded in the PR)

## Phase 8: User Story 6 - Entry points keep working (P3)

- [X] T018 [US6] `site/app.js` saves to storage, exports and shares through `encodeDocument`; `bin/archline.mjs` prints documents through it
- [X] T019 [US6] `test/cli.test.js`: `baseline`, `import-eventline`, `apply` and `view` work on version 5 documents; a version 4 file is refused
- [X] T020 [US6] Browser smoke check of the site: import an example, record a requirement, toggle EDA, share and reopen

## Phase 9: Polish

- [X] T021 [P] ADR-0008 (`.arch` text, format 5, exact eventline pin), ADR-0009 (style axes and topology), ADR-0010 (local kernel, temporary) in `docs/adr/`, indexed in `docs/adr/README.md`
- [X] T022 [P] Update `docs/design/EVENT-MODEL.md` (every Appendix A command and event), `docs/guardrails/ARCHITECTURE.md` (new layout, known principle III violations), `docs/architecture/README.md`, `README.md` if commands changed
- [X] T023 Amend `specs/constitution.md` to 1.1.0: composition roots may import the adapters they wire
- [X] T024 Commit `docs/project/ENGINE-PORT-PLAN.md`; run `node --test`; open the PR closing #3 with the difference table; after merge run `docs-steward maintain`

## Dependencies

Setup, then Foundational, then US1, US2, US3 in order (recordings come after the fixes so they pin the corrected behavior, and the comparison in T012 may add fixes); US4 to US6 after US3; Polish last.

## Strategy

One PR. MVP is Phases 1 to 4. Total 24 tasks.

## Phase 10: Convergence

- [X] T025 Add a recorded scenario where a scaled document with a requirement and a position takes a real model update, and assert requirements, positions, `.arch` text and the fixed count are kept per US1/AC3 (partial)
- [X] T026 Assert the vendored bundle's release identity (its SHA-256, from eventline `182f928`) in `test/vendor.test.js` per US5/AC2 (partial)
- [X] T027 Keep the draft's source text in the recorded document per spec Key Entities, Recording (partial)
- [X] T028 Record each requirement alone on the store-grouped, unit and scaled contexts variants per spec Appendix C (partial)
