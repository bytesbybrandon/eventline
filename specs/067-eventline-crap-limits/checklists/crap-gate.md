# Requirements Checklist: eventline CRAP limits in CI

**Purpose**: Test whether the requirements for the CRAP gate and the reduction plan are complete, clear and consistent before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the limit each tier is held to named, with its source in PERFORMANCE-STANDARDS.md? [Completeness, Spec §FR-001]
- [ ] CHK002 Is what makes an allowed function "worse" defined with a recorded value and a rounding rule? [Completeness, Spec §FR-002]
- [ ] CHK003 Is the content of the allow list on the day the gate merges fully specified (which functions, which value, which reference)? [Completeness, Spec §FR-006]
- [ ] CHK004 Is what the gate pull request must not change listed? [Completeness, Spec §FR-008]
- [ ] CHK005 Are the documentation changes and their location required? [Completeness, Spec §FR-009]

## Clarity

- [ ] CHK006 Is "over" defined as strictly above the limit? [Clarity, Spec §Edge Cases]
- [ ] CHK007 Is the reported name of an anonymous function unambiguous, including one with no named function around it? [Clarity, Spec §FR-004]
- [ ] CHK008 Is the cause of each offender (coverage or complexity) defined by a rule a reader can apply to a measured row? [Clarity, Spec §FR-010]

## Consistency

- [ ] CHK009 Do the plain-text and object allow forms keep archline's and the root package's output and exit codes unchanged? [Consistency, Spec §FR-002, §SC-003]
- [ ] CHK010 Is the CC 30 ceiling still enforced after the old CI step is replaced, over at least the same paths? [Consistency, Spec §FR-007]

## Acceptance Criteria Quality

- [ ] CHK011 Can SC-001 be checked against a stated local count (51, of which 49 P0 and 2 P1)? [Measurability, Spec §SC-001]
- [ ] CHK012 Is the deliberate over-limit check described so that it is run locally and never pushed? [Measurability, Spec §SC-002]
- [ ] CHK013 Are the batch requirements (goldens, render outputs, bundles, bench tables) each testable by a named command? [Measurability, Spec §FR-011]

## Scenario and Edge Case Coverage

- [ ] CHK014 Is the case of two same-named functions in one file covered, with its limit stated? [Coverage, Spec §Edge Cases]
- [ ] CHK015 Is a difference between CI and local coverage measurements addressed? [Coverage, Spec §Edge Cases]
- [ ] CHK016 Is a stale allow entry (its function now under the limit) covered, with whether it fails or only warns? [Coverage, Spec §US2]
