# Requirements Checklist: shared event guards

**Purpose**: Test whether the requirements for #63 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the combined box condition fully specified, including its prefix, separator and route order? [Completeness, Spec §FR-001]
- [x] CHK002 Is the label of a non-owning command's arrow specified, including whether it carries `if`? [Completeness, Spec §FR-003]
- [x] CHK003 Is the drawing specified for each case in "Today's behavior": one command, two commands, two blocks of one command, and `always` plus a guard? [Completeness, Spec §US1, §US2]
- [x] CHK004 Is the treatment of a repeat box and the arrows into it specified? [Completeness, Spec §Edge Cases, §FR-003]
- [x] CHK005 Are the documentation, bundle budget and performance budget requirements stated? [Completeness, Spec §FR-010, §FR-011]

## Clarity

- [x] CHK006 Is "route" defined so that a branch recording one event twice, and a refusing branch, are unambiguous? [Clarity, Spec §Key Entities, §Edge Cases]
- [ ] CHK007 Is "owning command" defined so that it is clear which command's routes the box condition describes? [Clarity, Spec §Key Entities] (Reviewer: Key Entities does not say whether routes are gathered per command box or per actor and command group, and today `user -> choose` and `admin -> choose` share one `cmd:choose` box, so `admin`'s `large` route is dropped and the owning routes are ambiguous; align with #62 FR-001.)
- [x] CHK008 Is it clear how clipping applies to each guard in a combined condition or label, and that clipped-equal guards stay distinct? [Clarity, Spec §FR-006, §Assumptions]

## Consistency

- [x] CHK009 Do US2's scenarios and SC-003 agree with FR-003 on one arrow per command and event? [Consistency]
- [ ] CHK010 Does FR-004 (`always` alone) agree with FR-001's route listing and the Key Entities definition of a route? [Consistency] (Reviewer: FR-001 requires listing every route with no carve-out for FR-004, and Key Entities counts `always` as a route, so FR-001 should defer to FR-004 explicitly.)
- [x] CHK011 Do FR-002's unchanged default-only case and FR-005's byte-identical rule agree on which models keep today's output? [Consistency]

## Acceptance Criteria Quality

- [x] CHK012 Can SC-001 to SC-003 be checked from the output text alone, without judging layout by eye? [Measurability, Spec §Success Criteria]
- [x] CHK013 Is SC-004's set of unchanged models precise enough to test (which examples and guarantee models)? [Measurability, Spec §SC-004, §FR-009]

## Scope and Dependencies

- [x] CHK014 Is it stated that the parsed model, JSON output and rules do not change? [Scope, Spec §FR-008]
- [x] CHK015 Is the overlap with #62 and the rebase expectation recorded? [Dependency, Spec §Assumptions]
- [x] CHK016 Is the release kind and where the release note goes stated? [Scope, Spec §Assumptions]
