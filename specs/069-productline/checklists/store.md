# Requirements Checklist: the project store (lane C1)

**Purpose**: Test whether the requirements lane C1 builds are complete, clear and consistent before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the shape of every field of `project` specified, including which are optional and what an empty timeline looks like? [Completeness, Spec §Key Entities, §FR-002]
- [ ] CHK002 Is it specified what "the parts this tab changed" means for each part, so a write can merge them? [Completeness, Spec §FR-006, §FR-024]
- [ ] CHK003 Are the conditions that end a burst listed completely, including a change that arrives from another tab? [Completeness, Spec §FR-019, §FR-023]
- [ ] CHK004 Is the payload of `#share=` specified field by field, and is its encoding named? [Completeness, Spec §FR-028]
- [ ] CHK005 Is "an untouched baseline" defined well enough to decide when archline's document is not offered? [Completeness, Spec §FR-038]
- [ ] CHK006 Is the content of the project file specified, and how it differs from a share link? [Completeness, Spec §FR-033, §FR-028]

## Clarity

- [ ] CHK007 Is "can be drawn" in FR-004 defined as a check the store can run without the app? [Clarity, Spec §FR-004]
- [ ] CHK008 Is the gate for `.arch` text stated precisely enough that `decodeDocument` alone can never decide it? [Clarity, Spec §How archline's engine is used, §FR-036]
- [ ] CHK009 Is it clear which store results a conflict returns, and what "keeping this tab's version saves the other as a new project" writes? [Clarity, Spec §FR-025]
- [ ] CHK010 Is "the same" in FR-030 and FR-040 defined, such as equal text or equal parts? [Clarity, Spec §FR-030, §FR-040]

## Consistency

- [ ] CHK011 Do FR-016 and User Story 3 scenario 6 agree on what happens to a document that opens in archline but fails the gate? [Consistency, Spec §Clarifications]
- [ ] CHK012 Do FR-005 and FR-026 agree on whether positions have a revision of their own? [Consistency, Spec §FR-005, §FR-026, §Key Entities]
- [ ] CHK013 Do the lane C1 table and SC-008 agree on which scenarios get a test in this lane? [Consistency, Spec §Clarifications, §SC-008]

## Coverage

- [ ] CHK014 Does every row of the paper test map to a requirement the store implements? [Coverage, Spec §Paper test]
- [ ] CHK015 Are the edge cases about storage (full, deleted in another tab, newer version, damaged field) each tied to a store result? [Coverage, Spec §Edge Cases]
