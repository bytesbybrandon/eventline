# Requirements Checklist: remove slo, region, @slo, @ops and @cost, retire the deployment diagram

**Purpose**: Test whether the requirements for #197, #198 and #199 are complete, clear and consistent before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is every removed construct named, and is what an old model gets for it (an ordinary attribute or `unknown-annotation`) stated? [Completeness, Spec §FR-001, §FR-002]
- [x] CHK002 Is every reader of regions and `@cost` named for removal (summary, subtitle, containers group label, deployment diagram, `Model.regionCount`, split-guard)? [Completeness, Spec §FR-005, §FR-006]
- [ ] CHK003 Is every place the deployment diagram appears listed for removal? [Completeness, Spec §FR-007] (Reviewer: FR-007 omits the app's practice tab list in `site/app/practice-ui.js`, the playground's deployment availability gate and its "Add region: a, b" hint in `site/playground.js`, and the deployment tests in `test/` (diagram, links, board-crossings, cli-commands, readmodel-update, syntax, split-choice).)
- [x] CHK004 Are all examples and fixtures that use a removed construct listed, beyond the two the issue names? [Completeness, Spec §FR-010]
- [x] CHK005 Is everything that goes with `deprecated-construct` listed, and is what stays (`@trigger` forms) stated? [Completeness, Spec §FR-009]

## Clarity

- [ ] CHK006 Is it unambiguous that nothing singles out the removed forms, in code, messages or tests? [Clarity, Spec §FR-003] (Reviewer: US1's Independent Test and Acceptance Scenarios 1 and 2 describe checking models that write the removed forms, which contradicts FR-003, the Edge Cases and the Clarification that no test exercises them.)
- [x] CHK007 Is the new split-guard condition stated precisely enough to decide any model, including one with no system block? [Clarity, Spec §FR-006, Edge Cases]
- [ ] CHK008 Is it clear which uses of the word "region" in the docs stay? [Clarity, Spec §FR-011] (Reviewer: FR-011 keeps "region" prose about `@split`, but SC-003 requires a search of `lib/` for `regions` to find nothing outside comments, while FR-006 leaves the split-guard catalogue title and why, which say "regions", as strings.)

## Consistency

- [ ] CHK009 Do the user stories, requirements and success criteria agree on which annotations are affected and that namespaced forms are not? [Consistency, Spec §US1, §FR-002] (Reviewer: no section says what happens to namespaced forms such as `@arch.cost(...)`, which draw `unchecked-namespace` rather than `unknown-annotation`.)
- [x] CHK010 Does the spec keep `data-classification` everywhere it removes `slo` and `region`? [Consistency, Spec §FR-004, §FR-005, §FR-012]

## Acceptance Criteria Quality

- [x] CHK011 Can "fires on the same models as today" be checked objectively? [Measurability, Spec §SC-002]
- [ ] CHK012 Are the golden changes stated up front so an unexpected change is visible? [Measurability, Spec §FR-013, §SC-005] (Reviewer: FR-013 defers the per-golden list to the PR and wrongly says every golden records each diagram (`parse-errors.json` records none), and it omits that every `link-target` message listing the kinds changes, including the `undrawable` golden's link to deployment.)

## Scenario and Edge Case Coverage

- [x] CHK013 Is it clear what happens to the existing tests that use the removed forms? [Edge Case, Spec §FR-003, Edge Cases]
- [x] CHK014 Is the behaviour of a request or link for the retired kind defined? [Coverage, Spec §US3]

## Dependencies and Assumptions

- [x] CHK015 Are the overlaps with lanes 062 and 058 (rule text on the site) and the merge order stated? [Dependency, Spec Assumptions]
- [x] CHK016 Are the bundle budgets (including lowering the diagrams budget), the release note and the no-docs-mention rule stated? [Assumption, Spec §FR-011, §FR-014, §FR-015]
