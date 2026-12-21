# Requirements Checklist: remove slo, region, @slo, @ops and @cost, retire the deployment diagram

**Purpose**: Test whether the requirements for #197, #198 and #199 are complete, clear and consistent before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is every removed construct named, with the replacement its parse error names? [Completeness, Spec §FR-001, §FR-002]
- [ ] CHK002 Is every reader of regions and `@cost` named for removal (summary, subtitle, containers group label, deployment diagram, `Model.regionCount`, split-guard)? [Completeness, Spec §FR-005, §FR-006]
- [ ] CHK003 Is every place the deployment diagram appears listed for removal? [Completeness, Spec §FR-007]
- [ ] CHK004 Are all examples and fixtures that use a removed construct listed, beyond the two the issue names? [Completeness, Spec §FR-010]
- [ ] CHK005 Is everything that goes with `deprecated-construct` listed, and is what stays (`@trigger` forms) stated? [Completeness, Spec §FR-009]

## Clarity

- [ ] CHK006 Is the line each parse error reports at defined for system keys and for annotations? [Clarity, Spec §FR-001, §FR-002, Edge Cases]
- [ ] CHK007 Is the new split-guard condition stated precisely enough to decide any model, including one with no system block? [Clarity, Spec §FR-006, Edge Cases]
- [ ] CHK008 Is it clear which uses of the word "region" in the docs stay? [Clarity, Spec §FR-011]

## Consistency

- [ ] CHK009 Do the user stories, requirements and success criteria agree on which annotations are affected and that namespaced forms are not? [Consistency, Spec §US1, §FR-002]
- [ ] CHK010 Does the spec keep `data-classification` everywhere it removes `slo` and `region`? [Consistency, Spec §FR-004, §FR-005, §FR-012]

## Acceptance Criteria Quality

- [ ] CHK011 Can "fires on the same models as today" be checked objectively? [Measurability, Spec §SC-002]
- [ ] CHK012 Are the golden changes stated up front so an unexpected change is visible? [Measurability, Spec §FR-013, §SC-005]

## Scenario and Edge Case Coverage

- [ ] CHK013 Are lookalike keys (`slos:`, `regional:`) and empty values covered? [Edge Case, Spec Edge Cases]
- [ ] CHK014 Is the behaviour of a request or link for the retired kind defined? [Coverage, Spec §US3]

## Dependencies and Assumptions

- [ ] CHK015 Are the overlaps with lanes 062 and 058 (rule text on the site) and the merge order stated? [Dependency, Spec Assumptions]
- [ ] CHK016 Are the bundle budgets, the release note and the no-link rule for archline stated? [Assumption, Spec §FR-003, §FR-014, §FR-015]
