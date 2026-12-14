# Requirements Checklist: always edge (language and checks)

**Purpose**: Test whether the `always` requirements are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Are all forms of the edge (long, short, any position) stated as equivalent? [Completeness, Spec §FR-001]
- [x] CHK002 Is every parse error case listed with the line it is reported on? [Completeness, Spec §FR-003]
- [ ] CHK003 Are all outputs that list a command's recorded events named, including command-line outputs? [Completeness, Spec §FR-008] (Reviewer: The `events` CLI output (lib/commands/events.js, which lists who records each event) is named nowhere; spec FR-008 names only the board and the Assumptions name only `commands`.)
- [x] CHK004 Is the release version and release-note wording requirement stated? [Completeness, Spec §FR-011]
- [x] CHK005 Are the editors that must color `always` named individually? [Completeness, Spec §FR-009]

## Clarity

- [ ] CHK006 Is "recorded together with whichever branch runs" defined as the same write, with no ordering between the always events and branch events? [Clarity, Spec §FR-001] (Reviewer: Spec US1 and FR-001 say "in the same write" but no artifact states that there is no ordering between the always events and the branch events.)
- [x] CHK007 Is "does not count as a branch or a guard" tied to the specific rules it affects? [Clarity, Spec §FR-002]
- [ ] CHK008 Is the reported line for findings about always events unambiguous? [Clarity, Spec §FR-005] (Reviewer: FR-005 gives the always edge's line, but nothing says which line a finding uses for an event recorded by both the always edge and a branch (Edge Cases allow that case).)
- [x] CHK009 Is the severity of the "always events can never be recorded" finding specified? [Gap, Spec §FR-006]

## Consistency

- [x] CHK010 Does the refusal rule in FR-004 agree with the never-recorded finding in FR-006? [Consistency]
- [ ] CHK011 Do the acceptance scenarios for misuse match the FR-003 list one for one? [Consistency, Spec §US2] (Reviewer: US2 lists five misuses while FR-003 lists six; the empty `--[always]--> []` case appears only in Edge Cases, not as a US2 scenario.)
- [x] CHK012 Is the policy decision consistent between the clarification, FR-003 and the assumptions? [Consistency, Spec §Clarifications]
- [ ] CHK013 Does the `many-events` exclusion agree with "always events count as recorded" for every other check? [Consistency, Spec §FR-005, §FR-007] (Reviewer: FR-005 says every check counts always events with no stated exception, while FR-007 excludes them from `many-events`, so US3 and quickstart step 4 ("same findings" as the repeated-event model) contradict FR-007 when the repeated model trips `many-events`.)

## Acceptance Criteria Quality

- [ ] CHK014 Is SC-001's comparison model (event repeated in each recording branch) defined precisely enough to reproduce? [Measurability, Spec §SC-001] (Reviewer: SC-001 says the event is repeated "in each branch" while US3 says "each recording branch", and neither states where in each branch it goes or whether finding lines are compared.)
- [x] CHK015 Is SC-004's performance budget traceable to a named standard? [Measurability, Spec §SC-004]

## Scenario and Edge Case Coverage

- [x] CHK016 Is an always event that a branch also records covered, including how many times it counts? [Edge Case, Spec §Edge Cases]
- [ ] CHK017 Are scenarios that omit or include always events covered? [Coverage, Spec §Edge Cases] (Reviewer: Edge Cases and Assumptions cover only a scenario that omits always events; a scenario whose `then [...]` includes them is not stated as allowed or checked.)
- [x] CHK018 Is a command with only refusing branches plus an always edge covered as a check, not a parse error? [Coverage, Spec §US3]
- [x] CHK019 Is the behavior for existing models that used `always` as a guard name stated? [Coverage, Spec §Clarifications]

## Dependencies and Assumptions

- [x] CHK020 Are the dependencies on short guard arrows (#35) and predefined events (#39) stated as already present? [Assumption]
- [x] CHK021 Is the docs examples check named as the gate for the new docs example? [Dependency, Spec §FR-010]
