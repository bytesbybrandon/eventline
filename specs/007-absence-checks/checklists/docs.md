# Requirements Checklist: absence checks (docs and rule wording)

**Purpose**: Test whether the requirements for #82 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the location of the new docs section stated precisely enough to find? [Completeness, Spec §FR-001]
- [ ] CHK002 Are both the catalogue entry and the finding message covered by requirements? [Completeness, Spec §FR-003, §FR-004]
- [ ] CHK003 Is regenerating `docs/RULES.md` required? [Completeness, Spec §FR-005]

## Clarity

- [ ] CHK004 Is "plain fact" versus "`*` fact" defined in terms a reader can apply? [Clarity, Spec §US1]
- [ ] CHK005 Is the suggested text in the finding specified with the exact forms it must contain? [Clarity, Spec §SC-002]

## Consistency

- [ ] CHK006 Does FR-006 (no behavior change) agree with the finding message change in FR-004? [Consistency]
- [ ] CHK007 Is the treatment of `@optional` on a `*` fact consistent between Edge Cases and FR-003? [Consistency, Spec §Edge Cases]

## Acceptance Criteria Quality

- [ ] CHK008 Is SC-001 measurable for each named rule set? [Measurability, Spec §SC-001]
- [ ] CHK009 Is it clear which existing tests may change under SC-003? [Clarity, Spec §SC-003]

## Dependencies and Assumptions

- [ ] CHK010 Is the reliance on the glossary's existing `*` definition stated? [Assumption]
- [ ] CHK011 Is the boundary with #84 (tag queries) stated? [Dependency, Spec §Assumptions]
