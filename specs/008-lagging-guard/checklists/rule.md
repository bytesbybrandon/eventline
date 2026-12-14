# Requirements Checklist: lagging-guard

**Purpose**: Test whether the requirements for #89 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are all conditions for the warning to fire stated together in one requirement? [Completeness, Spec §FR-001]
- [ ] CHK002 Is the content of the finding (names and suggestions) fully specified? [Completeness, Spec §FR-003]
- [ ] CHK003 Are the catalogue entry, the regenerated rules page and the language reference text all required? [Completeness, Spec §FR-006]
- [ ] CHK004 Is the change to the shipped example and everything that shows it required? [Completeness, Spec §FR-007]

## Clarity

- [ ] CHK005 Is "a guard uses a read" defined precisely, including aliases, names and whole-word matching? [Clarity, Spec §FR-002, §Edge Cases]
- [ ] CHK006 Is "names an event read in on [...]" defined precisely? [Clarity, Spec §Assumptions]
- [ ] CHK007 Is the line the warning is reported on specified? [Gap]

## Consistency

- [ ] CHK008 Do the reference-data rules in US2 agree with FR-001's conditions? [Consistency, Spec §US2, §FR-001]
- [ ] CHK009 Does the freshness suppression in FR-005 agree with US3 and the edge cases? [Consistency]
- [ ] CHK010 Is the treatment of `@fresh` and `@eventual` consistent between US1 and FR-001? [Consistency]

## Acceptance Criteria Quality

- [ ] CHK011 Is SC-001 measurable with named models? [Measurability, Spec §SC-001]
- [ ] CHK012 Is SC-004 tied to a named performance budget? [Measurability, Spec §SC-004]

## Scenario and Edge Case Coverage

- [ ] CHK013 Are guards that use several reads, and reads used by several guards, covered? [Coverage, Spec §Edge Cases]
- [ ] CHK014 Are `default` branches and `always` edges excluded explicitly? [Coverage, Spec §Edge Cases]

## Dependencies and Assumptions

- [ ] CHK015 Is the choice of the core rule set, and its effect on existing models, stated? [Assumption]
- [ ] CHK016 Is the reliance on `@accept` behaving as for other rules stated? [Dependency, Spec §FR-004]
