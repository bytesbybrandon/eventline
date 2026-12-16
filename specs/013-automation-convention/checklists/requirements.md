# Requirements Checklist: automation convention

**Purpose**: Test whether the requirements for #104 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is it specified, for every shape of event-triggered policy (no `from`, `from` not fed by the trigger, `from` fed by the trigger), what the board draws under each rule set? [Completeness, Spec §US1, §US2, §FR-001, §FR-002]
- [x] CHK002 Is it specified how the rule set reaches the board from the library, the CLI (`diagram` and `diagrams`) and the playground, and what happens with an unknown value? [Completeness, Spec §FR-004]
- [ ] CHK003 Is the legend text for the new arrow, and the condition for showing each conditional legend entry, specified? [Completeness, Spec §FR-003] (Reviewer: §FR-003's general clause (describe every arrow and box style used, list none unused) goes beyond the two conditional entries in §Clarifications, since today's legend always lists the assumed event and the dashed read arrow and describes no other solid arrow.)
- [x] CHK004 Are the new reason, fix and issue message of `automation-reads-event` specified precisely enough to write them? [Completeness, Spec §FR-006, §Clarifications]
- [ ] CHK005 Is every doc that describes the implied read model or the policy shorthand named for update? [Completeness, Spec §FR-007] (Reviewer: §FR-007 omits the home page board alt text in `site/index.html`, which says each processor reads an implied read model, and the `EVENTLINE-AXI.md` line saying the board draws an implied read model, not only its new CLI option.)

## Clarity

- [ ] CHK006 Is "the rule's guard" as the edge label defined for named policies with several rules and for rules with no guard? [Clarity, Spec §FR-002, §Edge Cases] (Reviewer: §Edge Cases says a named policy gets one guard-labelled edge per rule "as the read edges are today", but today a named policy has one unlabelled input edge and its guards sit on the result edges, so §FR-002 and §Edge Cases disagree with the code.)
- [x] CHK007 Is it clear which rule sets count as "teaching the to-do read model", and that workshop is one of them? [Clarity, Spec §FR-001, §US2]
- [ ] CHK008 Is "matches today's board" for eventmodeling and slicerm defined in a checkable way (same nodes, edges and labels)? [Clarity, Spec §US2, §SC-001] (Reviewer: §US2 and §SC-001 do not say what today's board is compared against, since §Assumptions keeps goldens core only and the regenerated goldens no longer hold the old board.)

## Consistency

- [x] CHK009 Do the board header comment, ARCHITECTURE "One rule" and LANGUAGE wording required by §FR-007 agree with the drawing rules in §FR-001 and §FR-002? [Consistency]
- [x] CHK010 Is reusing the `triggers` kind for event-to-processor edges consistent with how the timer edge is drawn, exported and traced in the playground? [Consistency, Spec §FR-002, §FR-005]
- [x] CHK011 Do the CLI `--profile` values and default for `diagram` match those of `validate`? [Consistency, Spec §FR-004]

## Coverage and edge cases

- [x] CHK012 Are shared triggers (two policies on one event) specified for both core and eventmodeling? [Coverage, Spec §Edge Cases]
- [x] CHK013 Are assumed and declared trigger events covered under core? [Coverage, Spec §Edge Cases]
- [x] CHK014 Is the playground click-to-source behaviour specified under both rule sets? [Coverage, Spec §Edge Cases]

## Measurability and scope

- [ ] CHK015 Are the expected golden changes bounded so an unexpected change would be noticed? [Measurability, Spec §SC-003, §FR-008] (Reviewer: §SC-003 bounds golden changes to core boards, but the goldens also pin `check` under every profile, so the new `automation-reads-event` message from §FR-006 changes the check section of six goldens too.)
- [x] CHK016 Are the default for callers passing no rule set, its release note, and the out-of-scope tickets (#102, #106) stated? [Scope, Spec §Assumptions]
