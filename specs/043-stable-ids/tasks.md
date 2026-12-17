# Tasks: Optional stable ids with @id(...) on every element

**Input**: `specs/043-stable-ids/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 to SC-005; new ones go in `products/eventline/test/stable-ids.test.js`.
Paths below are under `products/eventline/` unless they start with `specs/`.

## Phase 1: Setup

- [X] T001 Run `node scripts/bench.js` three times on the branch base and record the medians and the gzip bytes of `site/eventline.js` (baseline in `specs/043-stable-ids/plan.md`)
- [X] T002 Save `parse -f json` and `validate -f json` of every file in `examples/` and `site/examples/` from the branch base outside the repository, as the byte-comparison baseline (research R9)

## Phase 2: Foundational

- [X] T003 Tests: `idFrom` accepts `@id(pay-invoice)` and `@id("pay-invoice")` and rejects each malformed form of FR-005 and a repeated `@id` with the FR-006 message (data-model.md `Id`), in `test/stable-ids.test.js`
- [X] T004 Add `idFrom(ann, line)` beside `takeOnce` (research R1) and `noId(ann, line, message)` (research R4), with doc comments and budget blocks, in `lib/parser.js`
- [X] T005 Add `idElements(model)` returning one entry per block in source order with `kind`, `key`, `name`, `line`, `id` (data-model.md `Element.kind`, `Element.key`, research R5), exported, in `lib/rules/core.js`

## Phase 3: User Story 1 - Give an element a stable id (P1)

- [X] T006 [US1] Tests: the issue's example without its worker line parses with its nine ids on the fields of data-model.md "Parsed model changes"; `@id` is never in `annotations`; actors, services and contexts keep `@note` in `annotations`; `id:` attributes stay attributes; a bare `event x @id(x)` and `from [V] @id(x) @note("n") -> w -> go()` parse; a model with no `@id` gains no key, in `test/stable-ids.test.js`
- [X] T007 [US1] Call `idFrom` in `parseCommand`, `parseView`, `parseBoundary` and `parsePolicy`, reading annotations after a read-model start's `from [...]` list (data-model.md `commands[].id`, `views[].id`, `boundaries[].id`, `policies[].id`), in `lib/parser.js`
- [X] T008 [US1] Read annotations on actors and services after the block and on contexts before `{`, set `annotations` only when keys remain after `idFrom` (data-model.md `actors[].annotations`, `contexts[].annotations`), and let a bare event declaration take any annotation in `FORMS` and `parseEventDeclaration`, in `lib/parser.js`
- [X] T009 [US1] Copy a declaration's `id` to `events[].declared.id` in `finalize` (data-model.md `events[].declared.id`), in `lib/model.js`
- [X] T010 [US1] Test: no element in the parse output of any example has an `id` key, and no actor, service or context has `annotations`, in `test/stable-ids.test.js`; and compare `parse -f json` and `validate -f json` of every example with the T002 baseline byte for byte before the PR

## Phase 4: User Story 2 - Be stopped when an id cannot be an id (P1)

- [X] T011 [US2] Tests: each malformed form of US2 scenario 1 on a command, an actor and a context gives one parse error with its FR-005 message at the element's line; `@id` twice gives the FR-006 message; `@id` in each position of FR-007 (branch, policy rule, `always` edge, `on [...]`, read-model source list, scenario `given` and `then`, command and policy `from [...]`) gives that row's message; the same models without `@id` still parse, in `test/stable-ids.test.js`
- [X] T012 [US2] Call `noId` at each `parseEmissions` and `parseFact` call site with the FR-007 message for that position (research R4), in `lib/parser.js`

## Phase 5: User Story 3 - Be told when ids collide or disagree (P1)

- [X] T013 [US3] Tests: fixtures F1 to F6 give exactly the `duplicate-id` and `id-conflict` findings of US3 with the FR-008, FR-009, FR-009a and FR-010a messages and lines (data-model.md "Findings"); three users give one finding; boundaries and read models in two contexts are two elements; a read model or context written twice with different ids gives `id-conflict`; F1 still draws with `board`, in `test/stable-ids.test.js`
- [X] T014 [US3] Implement `idIssues(model)` over `idElements` with two Maps (research R5), appended to `coreIssues`, in `lib/rules/core.js`
- [X] T015 [US3] Add `duplicate-id` and `id-conflict` directly after `confidence-level` with the FR-012 texts and examples, in `lib/rules/catalogue.js`

## Phase 6: User Story 4 - See which elements still lack an id (P3)

- [X] T016 [US4] Tests: F7 gives the US4 scenario 1 message under eventmodeling, slicerm and workshop and nothing under core; 4 of 5 with ids reads `1 of 5 commands has no id`; models with no ids and kinds fully with or without ids give nothing, in `test/stable-ids.test.js`
- [X] T017 [US4] Implement `idCoverage(model)` inside `eventmodelingIssues` (research R6, data-model.md `Element.plural`), in `lib/rules/profile.js`
- [X] T018 [US4] Add `id-coverage` directly after `slice-no-scenario` with the FR-012 texts and examples, in `lib/rules/catalogue.js`

## Phase 7: User Story 5 - Read how ids work (P2)

- [X] T019 [US5] Add `### Stable ids` to section 9, the annotation slots to the section 8 grammar, and the `@note` sentence to "Notes and annotations" (FR-013), in `docs/LANGUAGE.md`
- [X] T020 [US5] Regenerate `docs/RULES.md` with `node scripts/build-rules-doc.js`

## Phase 8: Polish

- [X] T021 Run `node scripts/build-site.js`, commit `site/eventline.js`, and measure its gzip size (FR-015)
- [X] T022 Run `npm test` from the repository root
- [X] T023 Run `node scripts/bench.js` three times after the change, at a quiet window cleared by the team lead, and put both median tables and the bundle size in the PR (FR-016)
- [ ] T024 Open the PR to main with a release note in the body and no version bump, and watch CI with `gh pr checks --watch`

## Dependencies

- T003 and T004 come before every story; T005 comes before T014 and T017.
- US1 (T006 to T010) comes before US2, because the error tests reuse the new annotation slots.
- US3 and US4 depend only on Phase 2 and T007 to T009.
- US5 and Polish come last.

## Parallel examples

- US3 and US4 tests (T013, T016) touch one test file, so they run in sequence; T015 and T018 both touch `catalogue.js`, so neither is `[P]`.
- T019 (docs) can be written while T014 and T017 are coded.

## MVP

User Story 1 with Phase 2: ids parse and appear in the JSON output.
Total 24 tasks: Setup 2, Foundational 3, US1 5, US2 2, US3 3, US4 3, US5 2, Polish 4.
