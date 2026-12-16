# Tasks: Check where @confidence is written and which levels it uses

**Input**: `specs/042-confidence-annotations/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 to SC-004; new ones go in `test/confidence.test.js`.

## Phase 1: Setup

- [X] T001 Run `node scripts/bench.js` three times on the branch base and record the medians and the gzip bytes of `site/eventline.js` (baseline in `specs/042-confidence-annotations/plan.md`)

## Phase 2: Foundational

- [X] T002 Add `confidenceIssues(model)` and `confidenceProblems(value)` (research R1, R3), appended to `check` after `tagIssues`, reporting nothing yet, with a doc comment and budget block, in `lib/rules/core.js`

## Phase 3: User Story 1 - Be told when @confidence is not on a recorded event (P1)

- [X] T003 [US1] Tests: `@confidence` on a command, boundary, read model, unnamed event policy, named policy, timer policy and event declaration each give one `confidence-placement` at the statement line with the FR-006a message (data-model.md placement row); recordings in a branch, policy rule and `always` edge give none; `@cost`, `@ops` and `@team` give nothing, in `test/confidence.test.js`
- [X] T004 [US1] Implement `confidence-placement` in `confidenceIssues` in `lib/rules/core.js`

## Phase 4: User Story 2 - Be told when a confidence level is not high, medium or low (P1)

- [X] T005 [US2] Tests: `banana`, bare, `()`, no level, `LOW`, unknown key, positional, angle bracket and repeated `@confidence` each give one `confidence-level` at the branch, rule or edge line with the FR-006a problems (data-model.md valid values); `high`, `medium`, `low`, `level=low`, with `reason` and `asOf`, give none; the issue model gives exactly one placement and one level finding, in `test/confidence.test.js`
- [X] T006 [US2] Implement `confidence-level` with `confidenceProblems` in `lib/rules/core.js`

## Phase 5: User Story 3 - Read one consistent definition of @confidence (P2)

- [X] T007 [US3] Change `confidence_fields`, remove `time_expr`, rewrite the line 374 fragment as a bracketed recording and widen normative rule 4 (FR-007), in `docs/LANGUAGE.md`
- [X] T008 [US3] Rewrite the Confidence Metadata fragment as a bracketed recording (FR-007), in `docs/GLOSSARY.md`
- [X] T009 [US3] Test: every `@confidence` in `examples/`, `site/examples/` and the docs fences gives no confidence finding, in `test/confidence.test.js`

## Phase 6: Polish

- [X] T010 Add `confidence-placement` and `confidence-level` after `source-system` with the FR-006 text and examples in `lib/rules/catalogue.js`; test that each bad example gives only its own rule, in `test/confidence.test.js`
- [X] T011 Run `node scripts/build-rules-doc.js` to regenerate `docs/RULES.md` and `node scripts/build-site.js` to rebuild `site/eventline.js`
- [X] T012 Run `npm test`, the quickstart, `node scripts/bench.js` three times alternating with main, and measure the gzip bytes of `site/eventline.js`; confirm no golden, example or diagram changed
- [ ] T013 Open the PR against main with "Closes #68", both bench tables, the bundle bytes and the release note, and watch CI
