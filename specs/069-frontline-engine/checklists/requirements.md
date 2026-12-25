# Requirements Checklist: frontline engine and CLI, first slice

**Purpose**: Test whether the requirements for the first frontline slice are complete, clear and consistent with the locked contract before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does every element contract 1.5 draws for InvoicesPage (part, inputs, button, refused state, succeeded state, gap) appear in an acceptance scenario? [Completeness, Spec §US1]
- [ ] CHK002 Are both suggested screens of 1.5 specified with their fields, command, planned tag, key, refusal and gaps? [Completeness, Spec §US1]
- [ ] CHK003 Are all five coverage items of 1.5, in order, with their lines and empty texts, required? [Completeness, Spec §US2, §FR-006]
- [ ] CHK004 Are demo 6.2 steps 3 and 4 (check 5 on a stale code, check 3 on the new code) required, as section 7 step 5 includes them? [Completeness, Spec §US3]
- [ ] CHK005 Are the files this feature must not change listed? [Completeness, Spec §FR-011]

## Clarity

- [ ] CHK006 Is it unambiguous which elements the suggestion rule applies to (no ui trigger) and that keys match by exact name? [Clarity, Spec §FR-004, §US1-5]
- [ ] CHK007 Is "self-contained HTML" defined so a reviewer can check it (nothing fetched)? [Clarity, Spec §FR-007]
- [ ] CHK008 Is when a read model gets the loading and not-found conventions, versus a plain field list, stated? [Clarity, Spec §FR-005]
- [ ] CHK009 Is the syntax of `@front.message` and `@front.empty` stated, with what happens to a malformed value? [Clarity, Spec §FR-003, §Edge Cases]

## Consistency

- [ ] CHK010 Does the spec keep the engine free of file access and take `parse` and `check` as dependencies, as contract 2.2 says? [Consistency, Spec §FR-002]
- [ ] CHK011 Is the `.front` sidecar deferral consistent with contract decision 2 and section 2.3? [Consistency, Spec §Clarifications, §Assumptions]
- [ ] CHK012 Do the twitter-ui requirements stay within the verification scope agreed in Clarifications? [Consistency, Spec §US4]

## Acceptance Criteria Quality

- [ ] CHK013 Is each success criterion checkable by a named command or test? [Measurability, Spec §SC-001 to §SC-005]
- [ ] CHK014 Is determinism of the output measurable (byte-identical HTML for the same input)? [Measurability, Spec §FR-008]
