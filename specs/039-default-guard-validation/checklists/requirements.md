# Requirements Checklist: default and guard validation

**Purpose**: Test whether the requirements for #65 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is each of the four rules given a name, severity, profile and category? [Completeness, Spec §FR-001 to §FR-004, §FR-007]
- [x] CHK002 Is the line every finding points at specified for each rule? [Completeness, Spec §FR-001 to §FR-004]
- [ ] CHK003 Is the content of each finding's message specified well enough to tell apart findings that share one source line? [Completeness, Spec §Edge Cases] (Reviewer: no message text is specified, and FR-001 names only the command, so the second and third defaults of US1 scenario 2 written on one line give identical findings, contradicting the Edge Cases claim that same-line findings differ by guard text or events.)
- [ ] CHK004 Are the documentation changes (catalogue, generated rules page, language reference) all required? [Completeness, Spec §FR-007] (Reviewer: FR-007 requires the catalogue entries but not their title, why, fix or example text, and its LANGUAGE.md sentence covers one default, last, and non-empty guards but not repeated guards or that branches are tried in order.)
- [x] CHK005 Is the treatment of refusing branches specified for both the default and non-final cases? [Completeness, Spec §US2, §Edge Cases]

## Clarity

- [x] CHK006 Is "empty guard" defined precisely, including blank and comment-only guards? [Clarity, Spec §FR-003, §Edge Cases]
- [x] CHK007 Is "exact duplicate" defined precisely, including whitespace and case? [Clarity, Spec §FR-004, §Assumptions]
- [x] CHK008 Is the unit of grouping (one command block) defined unambiguously against repeated blocks and several callers? [Clarity, Spec §FR-005, §Clarifications]
- [x] CHK009 Is it clear which branches count as "after the default" when several defaults appear? [Clarity, Spec §FR-002, §US2]

## Consistency

- [ ] CHK010 Do the requirements avoid reporting one branch under two of the new rules? [Consistency, Spec §FR-002, §FR-004, §US2] (Reviewer: FR-002 reports every non-default branch after the default, so an empty guard after a default also gets FR-003 and a repeated guard after a default also gets FR-004; only the default-after-default case is excluded, and US2 scenario 4 covers just that one model.)
- [x] CHK011 Is the relation to `missing-default`, `default-rejects` and `policy-guard` consistent across user stories and requirements? [Consistency, Spec §FR-008, §US3]
- [x] CHK012 Is the exclusion of the `always` edge consistent with the language reference? [Consistency, Spec §FR-006, §US2]

## Measurability

- [x] CHK013 Can each success criterion be checked with an exact count of findings on a named model? [Measurability, Spec §SC-001 to §SC-003]
- [x] CHK014 Is "no existing output changes" stated in a way a test can verify (examples, fixtures, goldens, diagrams)? [Measurability, Spec §FR-008, §SC-004]
- [x] CHK015 Is the performance requirement tied to a measurement the PR must include? [Measurability, Spec §FR-009]

## Scope

- [x] CHK016 Are the out-of-scope items (policy rules, predicate solving, diagram changes) stated explicitly? [Scope, Spec §Assumptions, §FR-004, §FR-008]
