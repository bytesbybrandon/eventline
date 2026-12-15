# Tasks: Declare whether a read model is updated inline or async

**Input**: `specs/022-readmodel-update/`
**Tests**: in the new `test/readmodel-update.test.js`, plus `test/rules.test.js`, `test/lagging-guard.test.js`, `test/cli-commands.test.js`, `test/docs-examples.test.js` and the unchanged guarantee goldens of `test/guarantee.test.js`.

## Phase 1: Setup

- [ ] T001 Run `npm test`, `node scripts/bench.js` and the system diagram timing before changes, and keep the tables for the PR (recorded in plan.md)

## Phase 2: User Story 1 - Parse the update mode (P1)

- [ ] T002 [US1] Tests: the URL shortener model gives `update: 'inline'` and `update: 'async'` with no `update` in `annotations`; `parse -f json` carries `views[].update`; a read model with no `@update` has no `update` key; `@update` on a command stays in its annotations, in `test/readmodel-update.test.js`
- [ ] T003 [US1] Tests: parse errors on the read model's line for bare `@update`, `@update()`, `@update(sync)`, `@update(mode=inline)`, `@update("inline")`, `@update<inline>`, `@update(inline, async)` and two `@update`, each naming `inline` and `async`, in `test/readmodel-update.test.js`
- [ ] T004 [US1] Add `updateFrom` to `lib/parser.js`, called from `parseView`, and update the budget blocks

## Phase 3: User Story 2 - inline-foreign-event (P1)

- [ ] T005 [US2] Tests: the five scenarios of User Story 2 and the edge cases (recorded in its own and another context, a policy recording, an external actor's command, a model with no contexts, a source folded twice, the exact `<where>` text for one, several and mixed contexts), in `test/readmodel-update.test.js`
- [ ] T006 [US2] Add `inlineIssues` to `viewIssues` in `lib/rules/core.js` and update the budget blocks

## Phase 4: User Story 3 - strong-async-read and existing rules (P1)

- [ ] T007 [US3] Tests: the five scenarios of User Story 3, including no `lagging-guard` beside `strong-async-read`, no finding on a policy read, `lagging-guard` quiet on inline reads under every freshness, and `freshness` still reported for an inline read with no stance; the existing `test/lagging-guard.test.js` passes unchanged, in `test/readmodel-update.test.js`
- [ ] T008 [US3] In `lib/rules/core.js`: `facts` gains read models by name; `factIssues` adds `strong-async-read` and skips `lagging-guard` for inline reads; update the budget blocks
- [ ] T009 [US2, US3] Add `inline-foreign-event` and `strong-async-read` (references) with title, reason, fix and bad and good examples, and the new `lagging-guard` fix text, to `lib/rules/catalogue.js`; run `node scripts/build-rules-doc.js`

## Phase 5: User Story 4 - Diagrams and listing (P2)

- [ ] T010 [US4] Tests: containers, deployment and data flow labels and arrows for scenarios 1, 2, 4, 6 and 7 of User Story 4, cached labels, and unchanged diagrams and board without `@update`, in `test/readmodel-update.test.js`
- [ ] T011 [US4] Add `modeOf` and the inline arrows to `containers`, `dataflow` and `regionReaders` in `lib/diagram/system.js`; update the budget blocks
- [ ] T012 [US4] Tests: `views` ends the annotations column with `update inline` or `update async`, and lists as today without `@update`, in `test/readmodel-update.test.js`
- [ ] T013 [US4] Append the mode in `lib/commands/views.js`

## Phase 6: User Story 5 - Docs (P3)

- [ ] T014 [US5] `docs/LANGUAGE.md`: an "Update modes" part under Read models with the URL shortener example, the freshness meanings of FR-004 and both rules; the `lagging-guard` advice in Absence checks; `@update` in the Normative Extension Grammar; a line in Notes and annotations
- [ ] T015 [US5] `docs/GLOSSARY.md`: an "Update mode" entry and the two corrected Command sentences; `docs/EVENT-MODELING.md`: one line on inline and async read models
- [ ] T016 [US5] Confirm the playground highlighter, the modeling app editor and the docs site grammar color `@update` without change (FR-012)

## Phase 7: Polish

- [ ] T017 Run `node scripts/build-site.js`, `npm test`, `node scripts/bench.js` and the system diagram timing after; check the bundle stays under 60 kB gzip
- [ ] T018 Open the PR to main with the release note (FR-014), both bench tables and the diagram timings
