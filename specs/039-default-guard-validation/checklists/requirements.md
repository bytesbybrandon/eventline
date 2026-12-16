# Requirements Checklist: default and guard validation

**Purpose**: Test whether the requirements for #65 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is each of the four rules given a name, severity, profile and category? [Completeness, Spec §FR-001 to §FR-004, §FR-007]
- [ ] CHK002 Is the line every finding points at specified for each rule? [Completeness, Spec §FR-001 to §FR-004]
- [ ] CHK003 Is the content of each finding's message specified well enough to tell apart findings that share one source line? [Completeness, Spec §Edge Cases]
- [ ] CHK004 Are the documentation changes (catalogue, generated rules page, language reference) all required? [Completeness, Spec §FR-007]
- [ ] CHK005 Is the treatment of refusing branches specified for both the default and non-final cases? [Completeness, Spec §US2, §Edge Cases]

## Clarity

- [ ] CHK006 Is "empty guard" defined precisely, including blank and comment-only guards? [Clarity, Spec §FR-003, §Edge Cases]
- [ ] CHK007 Is "exact duplicate" defined precisely, including whitespace and case? [Clarity, Spec §FR-004, §Assumptions]
- [ ] CHK008 Is the unit of grouping (one command block) defined unambiguously against repeated blocks and several callers? [Clarity, Spec §FR-005, §Clarifications]
- [ ] CHK009 Is it clear which branches count as "after the default" when several defaults appear? [Clarity, Spec §FR-002, §US2]

## Consistency

- [ ] CHK010 Do the requirements avoid reporting one branch under two of the new rules? [Consistency, Spec §FR-002, §FR-004, §US2]
- [ ] CHK011 Is the relation to `missing-default`, `default-rejects` and `policy-guard` consistent across user stories and requirements? [Consistency, Spec §FR-008, §US3]
- [ ] CHK012 Is the exclusion of the `always` edge consistent with the language reference? [Consistency, Spec §FR-006, §US2]

## Measurability

- [ ] CHK013 Can each success criterion be checked with an exact count of findings on a named model? [Measurability, Spec §SC-001 to §SC-003]
- [ ] CHK014 Is "no existing output changes" stated in a way a test can verify (examples, fixtures, goldens, diagrams)? [Measurability, Spec §FR-008, §SC-004]
- [ ] CHK015 Is the performance requirement tied to a measurement the PR must include? [Measurability, Spec §FR-009]

## Scope

- [ ] CHK016 Are the out-of-scope items (policy rules, predicate solving, diagram changes) stated explicitly? [Scope, Spec §Assumptions, §FR-004, §FR-008]
