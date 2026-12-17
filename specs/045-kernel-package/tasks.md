# Tasks: Kernel package

**Input**: `specs/045-kernel-package/` (spec.md, plan.md, research.md, data-model.md, contracts/kernel-api.md, quickstart.md)
**Tests**: requested by SC-001 to SC-004; kernel tests go in `packages/kernel/test/`, eventline tests in `products/eventline/test/`.

## Phase 1: Setup

- [X] T001 Run `node scripts/bench.js` from `products/eventline` on main in a quiet slot and record the table and the gzip bytes of `site/eventline.js` (58,773)
- [X] T002 Replace the copy's `node_modules` link with a local folder of links to the shared install plus `@productline/kernel` pointing at `packages/kernel` (never committed)

## Phase 2: Foundational

- [X] T003 Tests then code: `lib/id-form.js` and `lib/words.js` (kind words, a/an, count words, lists, capped edit distance, nearest) in `packages/kernel/test/ids.test.js` (the word helpers are tested through the messages there and in `carrier.test.js`)
- [X] T004 Tests then code: `lib/diagnostics.js` (TIERS, SEVERITIES, finding, KernelError, kernel messages, acceptRule, canAccept) in `test/diagnostics.test.js`
- [X] T005 Tests then code: `lib/readonly.js` and `lib/version.js` (research R3, R5) in `test/version.test.js` and `test/overlay.test.js` (readonly through `carrier.test.js` and `overlay.test.js`)
- [X] T006 Set the kernel's `exports` (`./id-form`, `./example`, `./conformance`), `files` and `publishConfig.access` in `packages/kernel/package.json`

## Phase 3: User Story 1 - Write an extension against a published contract (P1)

- [X] T007 [US1] Tests: the issue's definition, reserved and malformed namespaces, versions, ranges, annotation `on` and `parse`, rule fields and tiers, profile fields, in `test/extension.test.js`
- [X] T008 [US1] Implement `defineExtension` and host validation in `lib/extension.js`

## Phase 4: User Story 2 - Load a set in a safe order (P1)

- [X] T009 [US2] Tests: order, two- and three-member cycles, missing and out-of-range requirements, host requirement, namespace twice (also the host's), outside namespace, profile outside, profile invariant, unknown include, unknown rule, several problems in one error, in `test/registry.test.js`
- [X] T010 [US2] Implement `createRegistry` (research R4) in `lib/registry.js`

## Phase 5: User Story 3 - Name an element (P1)

- [X] T011 [US3] Tests: keys, `#id` and name, broken with and without suggestion, ambiguous in contexts, outside a context, across kinds, three matches, shared id, kind restriction, `keyOf`, in `test/ids.test.js`
- [X] T012 [US3] Implement `KINDS`, `elementKey`, `createIndex` in `lib/ids.js`

## Phase 6: User Story 4 - Overlays and views (P1)

- [X] T013 [US4] Tests: `runCarrier` for each carrier (ctx, ref, report, line to source, undeclared annotation, wrong kind, unloaded namespace), `buildOverlay` shape, sources, `fact-twice`, `createView` scoping and read-only, in `test/carrier.test.js` and `test/overlay.test.js`
- [X] T014 [US4] Implement `lib/carrier.js` and `lib/overlay.js`
- [X] T015 [US4] Tests then code: `createSourceMap` in `test/source-map.test.js` and `lib/source-map.js`

## Phase 7: User Story 5 - Profiles and rules (P2)

- [X] T016 [US5] Tests: apply order, transitive includes, always-on rules, activation, demote then severity, bare names, unknown profile, in `test/profiles.test.js`
- [X] T017 [US5] Implement `resolveProfiles` in `lib/profiles.js`
- [X] T018 [US5] Tests then code: `runRules` with and without `profiles`, host checks, a check reporting another rule of its namespace, foreign namespace and unknown rule errors, in `test/rules.test.js` and `lib/rules.js`
- [X] T019 [US5] Export every part from `index.js` (contracts/kernel-api.md); test the export list in `test/exports.test.js`

## Phase 8: User Story 6 - Conformance (P2)

- [X] T020 [US6] Write `example.js` (spec FR-016) and the host fixture at 1.22.0 in `test/fixtures/host.js`; extend `test/purity.test.js` to `example.js`
- [X] T021 [US6] Tests: the example passes; one broken copy per check in `test/fixtures/broken/` fails naming its check, in `test/conformance.test.js`
- [X] T022 [US6] Implement `conformance.js` (research R7)

## Phase 9: User Story 7 - eventline uses the id form (P1)

- [X] T023 [US7] Test: `api.test.js` allows exactly `@productline/kernel/id-form`; `site.test.js` asserts no kernel registry strings in the bundle
- [X] T024 [US7] Require the id form in `lib/parser.js`; add the dependency in `products/eventline/package.json` and `package-lock.json`
- [X] T025 [US7] Resolve `@productline/kernel/...` in `scripts/build-site.js` (research R1); run `node scripts/build-site.js`; record the gzip size

## Phase 10: Polish

- [X] T026 `publish.yml` guard (research R8); CONTRIBUTING.md release order (spec FR-020); constitution 1.0.1 (spec FR-019)
- [X] T027 `docs/ARCHITECTURE.md` "The kernel" section, `packages/kernel/README.md`, PERFORMANCE-STANDARDS.md bundle row
- [X] T028 Run `npm test` from the root, the quickstart, and `node scripts/bench.js` after in a quiet slot; compare examples' parse and validate JSON with main

## Dependencies

- Phase 2 before everything; T008 before T010; T012 before T014; T010 and T014 before T017 and T018; T019 before T021 and T022; T024 before T025.
- Phase 9 can run beside Phases 3 to 8 once T003 and T006 are done.
