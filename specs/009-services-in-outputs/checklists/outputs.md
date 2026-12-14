# Requirements Checklist: services in outputs

**Purpose**: Test whether the requirements for #93 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are the columns, order and blanks of the `actors` table fully specified? [Completeness, Spec §FR-001]
- [ ] CHK002 Are the columns and placement of the `parse` services table specified? [Completeness, Spec §FR-002]
- [ ] CHK003 Is the placement of the `services` count specified? [Completeness, Spec §FR-003]
- [ ] CHK004 Is the documentation change required? [Completeness, Spec §FR-005]

## Clarity

- [ ] CHK005 Is the format of the `attributes` value defined, including attributes without a value? [Clarity, Spec §FR-004, §Assumptions, §Edge Cases]
- [ ] CHK006 Is "the model summary" pinned to a specific output? [Clarity, Spec §Assumptions]

## Consistency

- [ ] CHK007 Do US1's scenarios agree with FR-001 and SC-002 on what changes for a model without services? [Consistency]
- [ ] CHK008 Does the JSON shape stated in FR-001 agree with US1 and the clarification? [Consistency]

## Acceptance Criteria Quality

- [ ] CHK009 Are SC-001 to SC-003 measurable against named outputs? [Measurability]

## Scenario and Edge Case Coverage

- [ ] CHK010 Are models with only services, and services without attributes, covered? [Coverage, Spec §US1, §Edge Cases]
- [ ] CHK011 Is the overlap with #91 (`team`) bounded so this feature does not add a `team` column? [Coverage, Spec §FR-004]

## Dependencies and Assumptions

- [ ] CHK012 Is the effect on existing consumers of `actors -f json` stated? [Assumption, Spec §FR-001]
