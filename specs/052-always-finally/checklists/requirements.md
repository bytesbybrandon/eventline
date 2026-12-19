# Requirements Checklist: always works like finally

**Purpose**: Test whether the requirements for #185 are complete, clear and consistent before planning.
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the language change stated for every outcome: a branch that records, a branch that refuses, and no guarded branch matching? [Completeness, Spec §FR-001]
- [x] CHK002 Is every rule whose result depends on what a command can record listed with the change it needs? [Completeness, Spec §FR-004, §FR-005, §FR-006]
- [x] CHK003 Is every reader that does not change named, with the reason it already counts `always` events? [Completeness, Spec §FR-007] (Fixed: FR-007 lists every unchanged reader by kind, with confidence-level walked in place.)
- [x] CHK004 Are the docs that change named: LANGUAGE.md sections, catalogue text, RULES.md? [Completeness, Spec §FR-001, §FR-008] (Fixed: FR-001 names the @returns and @position bullets; FR-008 and FR-013 name the unknown-return and unknown-await catalogue text.)
- [x] CHK005 Is the parser clash message fix specified with its expected output? [Completeness, Spec §FR-012]

## Clarity

- [x] CHK006 Is the new rule's id, severity, profile, line and message content specified? [Clarity, Spec §FR-003]
- [x] CHK007 Is "can record the `always` events" defined by one condition that a test can check? [Clarity, Spec §FR-004]
- [x] CHK008 Is it clear whether the new rule and the `missing-default` exemption look at a command block or at every block of a caller? [Clarity, Spec §Edge Cases, §FR-002]
- [x] CHK009 Is it clear how the new rule matches events, by name regardless of fields? [Clarity, Spec §FR-003, §Edge Cases]

## Consistency

- [x] CHK010 Do US1 to US3's scenarios agree with FR-002 to FR-006 on which findings each model gets? [Consistency]
- [x] CHK011 Do the clarification answers appear in the requirements and edge cases they affect? [Consistency, Spec §Clarifications]
- [x] CHK012 Does the `no-events` requirement agree with US3 scenario 2, where every outcome refuses? [Consistency, Spec §FR-005, §US3]

## Acceptance Criteria Quality

- [x] CHK013 Does each of the issue's acceptance rows map to a success criterion or scenario that a test can check? [Measurability, Spec §SC-001]
- [x] CHK014 Are the golden, bundle and bench criteria measurable against named commands and limits? [Measurability, Spec §SC-002, §SC-003, §FR-010]

## Scenario and Edge Case Coverage

- [x] CHK015 Are the empty default `-[default]-> []`, an empty guarded branch and a command whose branches all refuse each covered? [Coverage, Spec §US1, §US3, §Edge Cases]
- [x] CHK016 Is the release impact stated, without a version bump in this change? [Coverage, Spec §FR-011]
