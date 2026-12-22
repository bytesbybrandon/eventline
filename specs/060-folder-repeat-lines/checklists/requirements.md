# Requirements Quality Checklist: Name both files and lines for repeats in a folder model

**Purpose**: Check that the spec for #214 is complete, clear and testable before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec cover each case the issue lists (worker, event, flow, policy and command)? [Completeness, Spec §US1, §US2, §FR-001, §FR-002]
- [x] CHK002 Are the other clash kinds of the policy-name message (read model, declared event, recorded event) specified after Q1? [Completeness, Spec §US2 scenarios 2 and 3, §FR-002]
- [ ] CHK003 Does the spec say which line is shown for an event that is only recorded, never declared? [Completeness, Spec §US2 scenario 3] (Reviewer: §US2 scenario 3 says the line "where the event first appears", but the single-file message uses eventLine(), which takes the first recording before any read (a read on line 1 and a record on line 4 gives "an event on line 4"), so the spec should name that line instead.)
- [x] CHK004 Does the spec state what happens when both declarations are in the same file of a folder? [Completeness, Spec §Edge Cases]
- [x] CHK005 Does the spec state that the playground and the library are unaffected, and why? [Completeness, Spec §Edge Cases, §FR-003]

## Clarity

- [x] CHK006 Is the exact message form for the folder case given, with where the file names and lines go? [Clarity, Spec §FR-001, §FR-002]
- [x] CHK007 Is it clear that lines are counted within each file, not across the joined text? [Clarity, Spec §Edge Cases]
- [x] CHK008 Is "the way #51 reports a repeated read model" tied to a concrete pinned message? [Clarity, Spec §Assumptions]

## Consistency

- [x] CHK009 Do the clarifications, the scenarios and FR-002 agree on the clash kinds covered? [Consistency, Spec §Clarifications]
- [x] CHK010 Is FR-005 (one mapping path) consistent with the #51 folder form used in FR-001? [Consistency, Spec §FR-001, §FR-005]
- [ ] CHK011 Is the single-file message promise (FR-003) consistent with the scenarios of US3? [Consistency, Spec §US3, §FR-003] (Reviewer: §US3 says each single-file message has `(first on line N)`, but the policy-name messages read "a command on line N" with no such parenthetical, and "joined-free line numbers" is undefined.)

## Measurability

- [x] CHK012 Can each acceptance case be checked by one test with two files of one folder? [Measurability, Spec §FR-004]
- [x] CHK013 Can SC-002 (existing tests and goldens unchanged) be checked objectively? [Measurability, Spec §SC-002]
- [x] CHK014 Is the bench threshold for the P0 parser change stated? [Measurability, Spec §SC-003, §FR-006]
