# Requirements Checklist: services in outputs

**Purpose**: Test whether the requirements for #93 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Are the columns, order and blanks of the `actors` table fully specified? [Completeness, Spec §FR-001]
- [ ] CHK002 Are the columns and placement of the `parse` services table specified? [Completeness, Spec §FR-002] (Reviewer: FR-002 names no exact column names or order for the `parse` services table, and "after actors" does not say immediately after the actors table and before commands, nor where it goes when there is no actors table.)
- [x] CHK003 Is the placement of the `services` count specified? [Completeness, Spec §FR-003]
- [x] CHK004 Is the documentation change required? [Completeness, Spec §FR-005]

## Clarity

- [ ] CHK005 Is the format of the `attributes` value defined, including attributes without a value? [Clarity, Spec §FR-004, §Assumptions, §Edge Cases] (Reviewer: the Edge Cases say `{ critical }` lists as `true` while the Assumptions say `key: value` pairs, so it is unclear whether the cell reads `critical: true` or `true`, FR-004 "as written" contradicts both, and the TOON quoting of a value that contains `, ` and the JSON type of `attributes` (string or object) are not stated.)
- [x] CHK006 Is "the model summary" pinned to a specific output? [Clarity, Spec §Assumptions]

## Consistency

- [x] CHK007 Do US1's scenarios agree with FR-001 and SC-002 on what changes for a model without services? [Consistency]
- [x] CHK008 Does the JSON shape stated in FR-001 agree with US1 and the clarification? [Consistency]

## Acceptance Criteria Quality

- [ ] CHK009 Are SC-001 to SC-003 measurable against named outputs? [Measurability] (Reviewer: SC-001 refers to "the test model" without naming it, and SC-002 is wrong as written because the counts header also changes from `counts[6]` to `counts[7]`.)

## Scenario and Edge Case Coverage

- [x] CHK010 Are models with only services, and services without attributes, covered? [Coverage, Spec §US1, §Edge Cases]
- [x] CHK011 Is the overlap with #91 (`team`) bounded so this feature does not add a `team` column? [Coverage, Spec §FR-004]

## Dependencies and Assumptions

- [ ] CHK012 Is the effect on existing consumers of `actors -f json` stated? [Assumption, Spec §FR-001] (Reviewer: FR-001 says the JSON stays a list but never states that existing consumers of `actors -f json` will now receive service rows and new `kind` and `attributes` keys, nor whether that counts as a breaking change for the package version.)
