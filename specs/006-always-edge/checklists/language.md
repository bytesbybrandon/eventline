# Requirements Checklist: always edge (language and checks)

**Purpose**: Test whether the `always` requirements are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are all forms of the edge (long, short, any position) stated as equivalent? [Completeness, Spec §FR-001]
- [ ] CHK002 Is every parse error case listed with the line it is reported on? [Completeness, Spec §FR-003]
- [ ] CHK003 Are all outputs that list a command's recorded events named, including command-line outputs? [Completeness, Spec §FR-008]
- [ ] CHK004 Is the release version and release-note wording requirement stated? [Completeness, Spec §FR-011]
- [ ] CHK005 Are the editors that must color `always` named individually? [Completeness, Spec §FR-009]

## Clarity

- [ ] CHK006 Is "recorded together with whichever branch runs" defined as the same write, with no ordering between the always events and branch events? [Clarity, Spec §FR-001]
- [ ] CHK007 Is "does not count as a branch or a guard" tied to the specific rules it affects? [Clarity, Spec §FR-002]
- [ ] CHK008 Is the reported line for findings about always events unambiguous? [Clarity, Spec §FR-005]
- [ ] CHK009 Is the severity of the "always events can never be recorded" finding specified? [Gap, Spec §FR-006]

## Consistency

- [ ] CHK010 Does the refusal rule in FR-004 agree with the never-recorded finding in FR-006? [Consistency]
- [ ] CHK011 Do the acceptance scenarios for misuse match the FR-003 list one for one? [Consistency, Spec §US2]
- [ ] CHK012 Is the policy decision consistent between the clarification, FR-003 and the assumptions? [Consistency, Spec §Clarifications]
- [ ] CHK013 Does the `many-events` exclusion agree with "always events count as recorded" for every other check? [Consistency, Spec §FR-005, §FR-007]

## Acceptance Criteria Quality

- [ ] CHK014 Is SC-001's comparison model (event repeated in each recording branch) defined precisely enough to reproduce? [Measurability, Spec §SC-001]
- [ ] CHK015 Is SC-004's performance budget traceable to a named standard? [Measurability, Spec §SC-004]

## Scenario and Edge Case Coverage

- [ ] CHK016 Is an always event that a branch also records covered, including how many times it counts? [Edge Case, Spec §Edge Cases]
- [ ] CHK017 Are scenarios that omit or include always events covered? [Coverage, Spec §Edge Cases]
- [ ] CHK018 Is a command with only refusing branches plus an always edge covered as a check, not a parse error? [Coverage, Spec §US3]
- [ ] CHK019 Is the behavior for existing models that used `always` as a guard name stated? [Coverage, Spec §Clarifications]

## Dependencies and Assumptions

- [ ] CHK020 Are the dependencies on short guard arrows (#35) and predefined events (#39) stated as already present? [Assumption]
- [ ] CHK021 Is the docs examples check named as the gate for the new docs example? [Dependency, Spec §FR-010]
