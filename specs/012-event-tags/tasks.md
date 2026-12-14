# Tasks: Declare tags on events for dynamic consistency boundaries

**Input**: `specs/012-event-tags/`
**Tests**: in the new `test/tags.test.js`, plus `test/cli-commands.test.js`, `test/rules.test.js`, `test/playground.test.js` and the unchanged goldens of `test/guarantee.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` before changes, and keep the bench table for the PR

## Phase 2: Foundational

- [X] T002 Tests: a model with no tags parses to the same `toJSON()` and `declarations` as before (no `tags` or `annotations` key), and `event name @other` with no field list keeps today's error, in `test/tags.test.js`
- [X] T003 Widen the `event` declaration match in `FORMS` to accept `@tags` after the name (research R2), and update the `parseOne` budget block, in `lib/parser.js`

## Phase 3: User Story 1 - Declare an event's tags (P1)

- [X] T004 [US1] Tests: the issue's declaration gives tags `pair` and `swiper` as `{ name, expr, fields }` (data-model Tag: `name`, `expr` squashed, `fields` deduped in written order, including an undeclared name); shorthand `@tags(swiperId)`; `@tags` on the next line; `@tags` beside `@note(...)` in either order with `annotations` kept; a tag sharing a field's name, in `test/tags.test.js`
- [X] T005 [US1] Tests: parse errors on the declaration's line for a bad tag name, a repeated tag name, `window`, `concat(a, b)`, `sorted(a)` with one name, empty `@tags()`, a second `@tags`, a `key=value` entry, and `@tags` with no field list (data-model Parse errors), in `test/tags.test.js`
- [X] T006 [US1] Read annotations after the field list in `parseEventDeclaration`, add `parseTags` turning the `@tags` entries into Tags with every error from T005, store `tags` and `annotations` on the declaration only when written, and give the function a budget block, in `lib/parser.js`
- [X] T007 [US1] Copy `tags` onto `events[].declared` only when present in `Model.finalize`, and update its budget block, in `lib/model.js`

## Phase 4: User Story 2 - Unsourced tag values (P1)

- [X] T008 [US2] Tests: one `unsourced-tag-value` warning per tag and missing name on the declaration's line, with the message in `contracts/outputs.md`; two missing names give two; a computed field that only a recording adds does not count; no finding when every name is declared; the rule runs under every profile, in `test/tags.test.js`
- [X] T009 [US2] Add `tagIssues(model)` with `unsourced-tag-value` to `lib/rules/core.js`, appended last in `check`, and update the `check` budget block
- [X] T010 [US2] Add `unsourced-tag-value` (core, warn) with title, reason, fix and a bad and good example to `lib/rules/catalogue.js`

## Phase 5: User Story 3 - Tags in the command line outputs (P2)

- [X] T011 [US3] Tests: `events` gains a `tags` column (`pair: sorted(swiperId, targetId), swiper: swiperId`, blank for untagged) in TOON, text and JSON only when some event has tags; `parse` prints `tags[n]{event,tags}` after boundaries and before policies only then; `parse -f json` carries `events[].declared.tags`; an untagged model's `events` and `parse` output is byte for byte today's in every format; the board SVG of the dating model equals that of the same model without `@tags`, in `test/cli-commands.test.js` and `test/tags.test.js`
- [X] T012 [P] [US3] Add the conditional `tags` column in `lib/commands/events.js`
- [X] T013 [P] [US3] Add the conditional `tags` table in `lib/commands/parse.js`

## Phase 6: User Story 4 - Tags on a recording (P2)

- [X] T014 [US4] Tests: one `tags-on-recording` warning on the branch line, the `always` edge line and the policy rule line; the declared and undeclared messages from `contracts/outputs.md`; the recording's tags are not added to the event; the model still parses, in `test/tags.test.js`
- [X] T015 [US4] Add `tags-on-recording` to `tagIssues` in `lib/rules/core.js`, walking `Model.recordings(cmd)` and policy rules (data-model Validation rules)
- [X] T016 [US4] Add `tags-on-recording` (core, warn) with title, reason, fix and a bad and good example to `lib/rules/catalogue.js`, and run `node scripts/build-rules-doc.js` to regenerate `docs/RULES.md`

## Phase 7: User Story 5 - Docs (P3)

- [X] T017 [P] [US5] Add a Tags part under Predefined events with syntax, shorthand, allowed values, reserved `window`, the field list requirement, both warnings and a working example, and the tag list in the Normative Extension Grammar, in `docs/LANGUAGE.md`
- [X] T018 [P] [US5] Add a Tag entry, saying boundaries do not use tags yet, in `docs/GLOSSARY.md`
- [X] T019 [P] [US5] Add one sentence to the DCB part saying events carry tags and tag queries come with #84, in `docs/EVENT-MODELING.md`
- [X] T020 [P] [US5] Document the `events` `tags` column and the `parse` `tags` table, both shown only when a model has tags, in `EVENTLINE-AXI.md`

## Phase 8: Polish

- [X] T021 Test that `@tags` is colored as an annotation in the playground, in `test/playground.test.js` (research R6)
- [X] T022 Run `node scripts/build-site.js`, confirm `site/eventline.js` stays at or under 60 kB gzip, and commit the rebuilt `site/eventline.js`
- [X] T023 Run `npm test` with no golden change, `node scripts/bench.js` after, the quickstart, and the `docs-steward` skill in maintain mode to refresh `.documentation/project.json` (baseline refresh left for after the parallel DCB and docs PRs merge, as in #93 and #89, because the one-line file conflicts across branches)

## Dependencies

- T003 before T004 to T007; T006 before T007; T007 before T009, T012, T013 and T015.
- Tests before their implementation in each story; T009 before T015 (same function); T010 before T016 (same file).
- Docs and polish last.

Totals: 23 tasks; US1 4, US2 3, US3 3, US4 3, US5 4, setup, foundational and polish 6.
