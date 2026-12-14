# Tasks: Query events by tag in a decision, with several queries per decision

**Input**: `specs/015-tag-queries/`
**Tests**: in the new `test/tag-queries.test.js`, plus `test/rules.test.js`, `test/playground.test.js`, the Mermaid export tests and the guarantee goldens of `test/guarantee.test.js`, four of which are regenerated on purpose.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` before changes, and keep the bench table for the PR

## Phase 2: Foundational

- [X] T002 Tests: a model with no tag queries parses to the same `toJSON()` as before (no `tags` key on any fact), in `test/tag-queries.test.js`
- [X] T003 Extract `tagEntry(entry, bad)` from `parseTags` (name rule, reserved `window`, value forms, `expr` normalization, `fields` dedup), keep every #83 test green, and update the budget block, in `lib/parser.js`

## Phase 3: User Story 1 - Query events by tag (P1)

- [X] T004 [US1] Tests: the dating `on [...]` gives `tags` `pair` and `swiper` as `{ name, expr, fields }` with `args` `''` and `window: 1d`; mixed order `targetId, #swiper: swiperId, window: 1d` gives `args` `targetId, window: 1d`; alias and `*` kept, in `test/tag-queries.test.js`
- [X] T005 [US1] Tests: parse errors on the command's line for `#pair` with no value, `# pair: x`, `#1a: x`, `#window: x`, `#p: concat(a, b)`, `#p: sorted(a)`, a repeated tag in one fact; and on the statement's line for a `#` entry in read model sources, a command's `from [...]` and a policy's `from [...]` (data-model Parse errors), in `test/tag-queries.test.js`
- [X] T006 [US1] Give `parseFact` and `parseFactList` a `tags` option that only `parseCommand`'s `on [...]` sets; split `#` entries out of `args` with `tagEntry`, keep the rest in written order joined with `, `, set `tags` only when written, refuse `#` entries without the option, and update the budget blocks, in `lib/parser.js`

## Phase 4: User Story 2 - Classic decisions and consistency scope (P1)

- [X] T007 [US2] Tests: a tag-querying command gets no `command-boundary`; a model with no boundary and a tag-querying command gets no `boundaries`; a command with both `in` and tag queries gets no finding; the reworded messages for an untagged model, in `test/tag-queries.test.js`
- [X] T008 [US2] Add `hasTagQuery(cmd)`; use it in `placementIssues` and `modelIssues`; reword both messages to say "a boundary or a tag query", in `lib/rules/core.js`
- [X] T009 [US2] Reword the reason and fix of `command-boundary` and `boundaries` in `lib/rules/catalogue.js`

## Phase 5: User Story 3 - Tag query findings (P1)

- [X] T010 [US3] Tests: `unknown-tag-query` once per undeclared tag naming the declared tags, and once per fact for an undeclared event; `unsourced-tag-query` once per tag and missing name, counting params, `in` args and annotation keys but not `on` or `from` names; the dating model has none, in `test/tag-queries.test.js`
- [X] T011 [US3] Add `tagQueryIssues(model)` to `lib/rules/core.js`, appended after `tagIssues` in `check`, and update the `check` budget block
- [X] T012 [US3] Add `unknown-tag-query` and `unsourced-tag-query` (core, warn) with title, reason, fix and a bad and good example to `lib/rules/catalogue.js`, and run `node scripts/build-rules-doc.js`
- [X] T013 [US3] Tests and change: the `optional-on` suggestion keeps a fact's tags as `#name: expr` before its remaining args, in `lib/rules/core.js` and `test/tag-queries.test.js`

## Phase 6: User Story 4 - Board and outputs (P2)

- [X] T014 [US4] Tests: the dating board's decides-from label is `*, #pair; *, #swiper, window 1d, as today`; no new group; `parse -f json` holds `commands[].on[].tags`; the Mermaid export writes `#` in labels as `#35;` and keeps click hrefs as written, in `test/tag-queries.test.js`
- [X] T015 [P] [US4] Add `#name` after `*` in `decideLabel`, and update the `placeDecides` budget block, in `lib/diagram/board.js`
- [X] T016 [P] [US4] Escape `#` in Mermaid node, group and edge labels, not in hrefs, in `lib/diagram/export.js`

## Phase 7: User Story 5 - Docs (P3)

- [X] T017 [P] [US5] Add tag queries under Absence checks with a working example, the DCB reason in Boundaries, the Tags part update (around line 516) and the query in the Normative Extension Grammar, in `docs/LANGUAGE.md`
- [X] T018 [P] [US5] Add a Tag query entry and update the Tag and boundary entries, in `docs/GLOSSARY.md`
- [X] T019 [P] [US5] Update the DCB sentence and the DCB table row, in `docs/EVENT-MODELING.md`

## Phase 8: Polish

- [X] T020 [P] Color `#name` like an annotation in `site/playground.js` and `docs-site/src/code/eventline.tmLanguage.json`, with a test in `test/playground.test.js`
- [X] T021 Regenerate the four guarantee goldens with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and confirm only the reworded messages changed
- [X] T022 Run `node scripts/build-site.js`, confirm `site/eventline.js` stays at or under 60 kB gzip, and commit the rebuilt bundle
- [X] T023 Run `npm test`, `node scripts/bench.js` after, and the quickstart; the `docs-steward` refresh of `.documentation/project.json` is left for after the parallel DCB PRs merge, as in #83

## Dependencies

- T003 before T006; T006 before T008, T011, T013 and T015.
- Tests before their implementation in each story; T008 before T011 (same file); T009 before T012 (same file).
- Goldens, site build and bench last.

Totals: 23 tasks; US1 3, US2 3, US3 4, US4 3, US5 3, setup, foundational and polish 7.
