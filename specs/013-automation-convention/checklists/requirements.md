# Requirements Checklist: automation convention

**Purpose**: Test whether the requirements for #104 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is it specified, for every shape of event-triggered policy (no `from`, `from` not fed by the trigger, `from` fed by the trigger), what the board draws under each rule set? [Completeness, Spec §US1, §US2, §FR-001, §FR-002]
- [ ] CHK002 Is it specified how the rule set reaches the board from the library, the CLI (`diagram` and `diagrams`) and the playground, and what happens with an unknown value? [Completeness, Spec §FR-004]
- [ ] CHK003 Is the legend text for the new arrow, and the condition for showing each conditional legend entry, specified? [Completeness, Spec §FR-003]
- [ ] CHK004 Are the new reason, fix and issue message of `automation-reads-event` specified precisely enough to write them? [Completeness, Spec §FR-006, §Clarifications]
- [ ] CHK005 Is every doc that describes the implied read model or the policy shorthand named for update? [Completeness, Spec §FR-007]

## Clarity

- [ ] CHK006 Is "the rule's guard" as the edge label defined for named policies with several rules and for rules with no guard? [Clarity, Spec §FR-002, §Edge Cases]
- [ ] CHK007 Is it clear which rule sets count as "teaching the to-do read model", and that workshop is one of them? [Clarity, Spec §FR-001, §US2]
- [ ] CHK008 Is "matches today's board" for eventmodeling and slicerm defined in a checkable way (same nodes, edges and labels)? [Clarity, Spec §US2, §SC-001]

## Consistency

- [ ] CHK009 Do the board header comment, ARCHITECTURE "One rule" and LANGUAGE wording required by §FR-007 agree with the drawing rules in §FR-001 and §FR-002? [Consistency]
- [ ] CHK010 Is reusing the `triggers` kind for event-to-processor edges consistent with how the timer edge is drawn, exported and traced in the playground? [Consistency, Spec §FR-002, §FR-005]
- [ ] CHK011 Do the CLI `--profile` values and default for `diagram` match those of `validate`? [Consistency, Spec §FR-004]

## Coverage and edge cases

- [ ] CHK012 Are shared triggers (two policies on one event) specified for both core and eventmodeling? [Coverage, Spec §Edge Cases]
- [ ] CHK013 Are assumed and declared trigger events covered under core? [Coverage, Spec §Edge Cases]
- [ ] CHK014 Is the playground click-to-source behaviour specified under both rule sets? [Coverage, Spec §Edge Cases]

## Measurability and scope

- [ ] CHK015 Are the expected golden changes bounded so an unexpected change would be noticed? [Measurability, Spec §SC-003, §FR-008]
- [ ] CHK016 Are the default for callers passing no rule set, its release note, and the out-of-scope tickets (#102, #106) stated? [Scope, Spec §Assumptions]
