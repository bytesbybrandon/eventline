# Requirements Checklist: service kind

**Purpose**: Test whether the requirements for #92 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are the meaning of `kind` and its exact allowed values specified? [Completeness, Spec §FR-001, §FR-002]
- [ ] CHK002 Is the finding fully specified: id, severity, line, wording content and catalogue group? [Completeness, Spec §FR-003, §FR-011]
- [ ] CHK003 Are the columns and their order specified for both `actors` and the `parse` services table? [Completeness, Spec §FR-007, §FR-008]
- [ ] CHK004 Is every doc change named with its file and place? [Completeness, Spec §FR-012]

## Clarity

- [ ] CHK005 Is the diagram line defined for a kind with a team, a kind without a team, each with and without a schedule, and no valid kind? [Clarity, Spec §FR-004, §FR-005, §FR-006]
- [ ] CHK006 Is it unambiguous which values count as no kind (absent, bare, empty) and which count as invalid (other case, `internal`, any other string)? [Clarity, Spec §FR-003, §Edge Cases]
- [ ] CHK007 Is the completion trigger context defined precisely enough to tell a service's braces from an actor's or from outside any braces? [Clarity, Spec §FR-009]

## Consistency

- [ ] CHK008 Do the user story scenarios agree with FR-003 to FR-010 on the finding, the diagram line, the columns and the completion? [Consistency]
- [ ] CHK009 Does the treatment of an invalid kind agree across the diagrams, the `component` cell and the `attributes` cell? [Consistency, Spec §FR-005, §FR-007, §Assumptions]
- [ ] CHK010 Do the recorded clarifications agree with the requirements they settle? [Consistency, Spec §Clarifications]

## Acceptance Criteria Quality

- [ ] CHK011 Are SC-001 to SC-004 measurable against one named model, with every service issuing a command so it is drawn? [Measurability]
- [ ] CHK012 Does SC-005 name every existing test file whose assertions change and where each new test goes? [Measurability, Spec §SC-005]

## Scenario and Edge Case Coverage

- [ ] CHK013 Is a declared service that is also a scheduled policy worker covered, with and without a team and a valid kind? [Coverage, Spec §US2, §FR-006]
- [ ] CHK014 Is the effect on existing models that carry `kind: internal` stated, including the tests that use it? [Coverage, Spec §Edge Cases]

## Dependencies and Assumptions

- [ ] CHK015 Is the effect on consumers of `actors -f json`, `parse` and `check` stated, with its version impact? [Assumption, Spec §FR-014]
- [ ] CHK016 Are the scope boundaries stated: no parser change, no shape change, board, deployment and context map unchanged, template unchanged, P0 bench needed? [Assumption, Spec §FR-004, §FR-010, §SC-006, §Key Entities]
