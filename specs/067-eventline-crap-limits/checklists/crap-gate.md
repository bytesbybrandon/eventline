# Requirements Checklist: eventline CRAP limits in CI

**Purpose**: Test whether the requirements for the CRAP gate and the reduction plan are complete, clear and consistent before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the limit each tier is held to named, with its source in PERFORMANCE-STANDARDS.md? [Completeness, Spec §FR-001]
- [x] CHK002 Is what makes an allowed function "worse" defined with a recorded value and a rounding rule? [Completeness, Spec §FR-002]
- [ ] CHK003 Is the content of the allow list on the day the gate merges fully specified (which functions, which value, which reference)? [Completeness, Spec §FR-006] (Reviewer: FR-006 needs batch names but the spec defines no batches (FR-010 defers them to a plan that does not exist yet), and the function set is 51 or 53 depending on whether the limit compares the rounded or exact score, see CHK006.)
- [x] CHK004 Is what the gate pull request must not change listed? [Completeness, Spec §FR-008]
- [x] CHK005 Are the documentation changes and their location required? [Completeness, Spec §FR-009]

## Clarity

- [ ] CHK006 Is "over" defined as strictly above the limit? [Clarity, Spec §Edge Cases] (Reviewer: Edge Cases says strictly above but not whether the exact or the one-decimal score is compared; today's --max-crap compares exactly (test/measure.test.js), under which lay and linkMap at 10.03 fail while showing 10.0.)
- [ ] CHK007 Is the reported name of an anonymous function unambiguous, including one with no named function around it? [Clarity, Spec §FR-004] (Reviewer: FR-004 names are not unique, since 156 keys would cover 580 functions in eventline, such as three callbacks named (anonymous in parseSteps) in lib/parser.js, and the spec does not say how they are told apart.)
- [ ] CHK008 Is the cause of each offender (coverage or complexity) defined by a rule a reader can apply to a measured row? [Clarity, Spec §FR-010] (Reviewer: FR-010 asks for the cause but gives no rule, such as complexity when CC is above the tier's CRAP limit and coverage otherwise.)

## Consistency

- [ ] CHK009 Do the plain-text and object allow forms keep archline's and the root package's output and exit codes unchanged? [Consistency, Spec §FR-002, §SC-003] (Reviewer: neither archline nor the root has any allow entries, and FR-004 renames anonymous functions for every package, which changes 83 rows of archline's table and 13 of the root's, contradicting SC-003.)
- [x] CHK010 Is the CC 30 ceiling still enforced after the old CI step is replaced, over at least the same paths? [Consistency, Spec §FR-007]

## Acceptance Criteria Quality

- [ ] CHK011 Can SC-001 be checked against a stated local count (51, of which 49 P0 and 2 P1)? [Measurability, Spec §SC-001] (Reviewer: a local measure on this branch gives 53 offenders (51 P0, 2 P1) by exact score and 51 (49 P0, 2 P1) only at one decimal, and FR-001 does not say which comparison tier mode uses.)
- [x] CHK012 Is the deliberate over-limit check described so that it is run locally and never pushed? [Measurability, Spec §SC-002]
- [ ] CHK013 Are the batch requirements (goldens, render outputs, bundles, bench tables) each testable by a named command? [Measurability, Spec §FR-011] (Reviewer: FR-011 names node scripts/bench.js only; the commands that prove the goldens, render outputs and bundle sizes unchanged are not named.)

## Scenario and Edge Case Coverage

- [ ] CHK014 Is the case of two same-named functions in one file covered, with its limit stated? [Coverage, Spec §Edge Cases] (Reviewer: the edge case does not say which value one entry records when the two functions differ (check 17 and 9, lay 11 and 10.03, at in lib/scopes.js 11 and 1), so the lower one can rise to the higher one unnoticed.)
- [ ] CHK015 Is a difference between CI and local coverage measurements addressed? [Coverage, Spec §Edge Cases] (Reviewer: the edge case says the first CI run is compared with the local table but not what happens when they differ, such as which run's values are recorded.)
- [x] CHK016 Is a stale allow entry (its function now under the limit) covered, with whether it fails or only warns? [Coverage, Spec §US2]
