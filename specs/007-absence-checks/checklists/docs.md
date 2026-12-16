# Requirements Checklist: absence checks (docs and rule wording)

**Purpose**: Test whether the requirements for #82 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the location of the new docs section stated precisely enough to find? [Completeness, Spec §FR-001]
- [x] CHK002 Are both the catalogue entry and the finding message covered by requirements? [Completeness, Spec §FR-003, §FR-004]
- [x] CHK003 Is regenerating `docs/RULES.md` required? [Completeness, Spec §FR-005]

## Clarity

- [ ] CHK004 Is "plain fact" versus "`*` fact" defined in terms a reader can apply? [Clarity, Spec §US1] (Reviewer: Spec §US1 never defines a plain fact as an on [...] fact written without `*`, and "must have happened" does not say whether that means at least one matching event or what the model does when there is none.)
- [ ] CHK005 Is the suggested text in the finding specified with the exact forms it must contain? [Clarity, Spec §SC-002] (Reviewer: SC-002 fixes the text for one fixture only, and neither FR-004 nor SC-002 says the form for a fact with no arguments or a window, or whether a command with several @optional facts gets one finding per fact or one naming all of them.)

## Consistency

- [x] CHK006 Does FR-006 (no behavior change) agree with the finding message change in FR-004? [Consistency]
- [ ] CHK007 Is the treatment of `@optional` on a `*` fact consistent between Edge Cases and FR-003? [Consistency, Spec §Edge Cases] (Reviewer: Edge Cases keeps the warning for `@optional` on a `*` fact, but FR-003 says the entry explains that a plain fact must have happened and FR-004 suggests the `*` form, so neither fits a fact that is already `*`.)

## Acceptance Criteria Quality

- [ ] CHK008 Is SC-001 measurable for each named rule set? [Measurability, Spec §SC-001] (Reviewer: SC-001 and FR-002 name three rule sets while the CLI has four (core, workshop, eventmodeling, slicerm), so workshop is unmeasured.)
- [ ] CHK009 Is it clear which existing tests may change under SC-003? [Clarity, Spec §SC-003] (Reviewer: Plan §Summary says one test quoting the old wording changes, research §R3 says it may need no change, and no existing test quotes the old wording at all, since test/syntax.test.js:215 matches the command name "two".)

## Dependencies and Assumptions

- [x] CHK010 Is the reliance on the glossary's existing `*` definition stated? [Assumption]
- [x] CHK011 Is the boundary with #84 (tag queries) stated? [Dependency, Spec §Assumptions]
