# Tasks: Remove slo, @ops, @cost and region, retire the deployment diagram, keep data-classification

**Input**: `specs/061-remove-slo-region/`
**Tests**: in `test/split-choice.test.js`, `test/parser.test.js`, `test/rulesets.test.js`, `test/open-catalogue.test.js`, `test/diagram.test.js`, `test/links.test.js`, `test/site.test.js` and the other files FR-007 names; goldens in `test/fixtures/guarantee/`.

## Phase 1: Setup

- [X] T001 Run `npm test`, `node scripts/bench.js` and record both bundle sizes before changes

## Phase 2: User Story 2 - split-guard without regions (P1)

- [X] T002 [US2] Tests: split-guard fires with no system block, one region and the former `@cost(regions=1)` scopes; message names no region count or `@cost`; deployment shard caption tests go, in `test/split-choice.test.js`
- [X] T003 [US2] Drop the region count from `splitIssues` and `splitFinding` in `lib/rules/core.js`, and `Model.regionCount` in `lib/model.js`
- [X] T004 [US2] Reword split-guard's title, why and fix in `lib/rules/catalogue.js`; add split-guard to the reworded exceptions in `test/open-catalogue.test.js`

## Phase 3: User Story 1 - the constructs leave the language (P1)

- [X] T005 [US1] Tests: the parsed system block has no `slo` or `regions`; `ANNOTATIONS` has none of `slo`, `ops`, `cost`; the summary keeps data-classification, in `test/parser.test.js` and `test/cli-commands.test.js`
- [X] T006 [US1] Drop `slo` and `region` from `parseSystem` in `lib/parser.js`; the summary lines in `lib/summary.js`; `cost`, `ops`, `slo` and the `slo:` sample in `lib/keywords.js`; the snippet in `site/app/complete.js`
- [X] T007 [US1] Delete `lib/rules/deprecations.js`, its call in `lib/rules/host.js`, the carried subject in `lib/rules/index.js`, the `deprecated-construct` catalogue entry, and `test/rulesets.test.js` lines 145 to 161 and the `deprecated-construct` handling in `test/open-catalogue.test.js`

## Phase 4: User Story 3 - retire the deployment diagram (P1)

- [X] T008 [US3] Tests: `KINDS` has no deployment; render of deployment fails as an unknown kind; deployment tests in diagram, links, board-crossings, cli-commands, readmodel-update and syntax go or change
- [X] T009 [US3] Remove deployment from `lib/diagram/kinds.js`, `lib/diagram/system.js` (builder, helpers, subtitle parts, containers label), `lib/diagram/links.js`, `bin/eventline-axi`, `scripts/build-site.js`
- [X] T010 [US3] Remove the tab, file name, gate and hint from `site/playground.js`, `site/index.html`, `site/app/index.html` and `site/app/practice-ui.js`
- [X] T011 [US3] Drop the deployment column from `scripts/bench.js` and point the `50x+@link` row at `context`

## Phase 5: User Story 4 - examples and docs (P2)

- [X] T012 [US4] Drop removed lines from `examples/`, `site/examples/`, `site/twitter-pure.dsl`, the model in `site/index.html`, the playground sample, `test/fixtures/guarantee/forms.dsl`, `models.js` and `test/fixtures/links-flow.dsl`
- [X] T013 [US4] Update LANGUAGE.md, GLOSSARY.md, SYSTEM-CONTEXT.md, ARCHITECTURE.md, EVENTLINE-AXI.md, EXAMPLES.md and the other current docs, and `docs-site/scripts/sync-docs.mjs`; run `node scripts/build-rules-doc.js`

## Phase 6: Polish

- [X] T014 Regenerate goldens with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js` and record each change
- [X] T015 Run `node scripts/build-site.js`; lower the `site/diagrams.js` budget in `test/site.test.js` and PERFORMANCE-STANDARDS.md; update the bench rows in PERFORMANCE-STANDARDS.md
- [X] T016 Run `npm test`, `node scripts/bench.js` and the quickstart; search for leftover mentions (SC-001, SC-003)
- [X] T017 docs-steward maintain mode, with its plan approved before it applies

## Dependencies

T001 first. T002 before T003 and T004. T005 before T006 and T007. T008 before T009 to T011. T012 and T013 after the code phases. T014 and T015 after all code and examples. T016 and T017 last.
