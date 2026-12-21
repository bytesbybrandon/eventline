# Requirements Quality Checklist: Name both files and lines for repeats in a folder model

**Purpose**: Check that the spec for #214 is complete, clear and testable before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec cover each case the issue lists (worker, event, flow, policy and command)? [Completeness, Spec §US1, §US2, §FR-001, §FR-002]
- [ ] CHK002 Are the other clash kinds of the policy-name message (read model, declared event, recorded event) specified after Q1? [Completeness, Spec §US2 scenarios 2 and 3, §FR-002]
- [ ] CHK003 Does the spec say which line is shown for an event that is only recorded, never declared? [Completeness, Spec §US2 scenario 3]
- [ ] CHK004 Does the spec state what happens when both declarations are in the same file of a folder? [Completeness, Spec §Edge Cases]
- [ ] CHK005 Does the spec state that the playground and the library are unaffected, and why? [Completeness, Spec §Edge Cases, §FR-003]

## Clarity

- [ ] CHK006 Is the exact message form for the folder case given, with where the file names and lines go? [Clarity, Spec §FR-001, §FR-002]
- [ ] CHK007 Is it clear that lines are counted within each file, not across the joined text? [Clarity, Spec §Edge Cases]
- [ ] CHK008 Is "the way #51 reports a repeated read model" tied to a concrete pinned message? [Clarity, Spec §Assumptions]

## Consistency

- [ ] CHK009 Do the clarifications, the scenarios and FR-002 agree on the clash kinds covered? [Consistency, Spec §Clarifications]
- [ ] CHK010 Is FR-005 (one mapping path) consistent with the #51 folder form used in FR-001? [Consistency, Spec §FR-001, §FR-005]
- [ ] CHK011 Is the single-file message promise (FR-003) consistent with the scenarios of US3? [Consistency, Spec §US3, §FR-003]

## Measurability

- [ ] CHK012 Can each acceptance case be checked by one test with two files of one folder? [Measurability, Spec §FR-004]
- [ ] CHK013 Can SC-002 (existing tests and goldens unchanged) be checked objectively? [Measurability, Spec §SC-002]
- [ ] CHK014 Is the bench threshold for the P0 parser change stated? [Measurability, Spec §SC-003, §FR-006]
