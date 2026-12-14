# Requirements Checklist: event tags

**Purpose**: Test whether the requirements for #83 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the full syntax of a tag list specified, including its position after the field list and the bare-name shorthand? [Completeness, Spec §FR-001]
- [ ] CHK002 Is every parse error the feature adds listed with its trigger and the line it names? [Completeness, Spec §FR-002, §FR-003, §FR-004, §FR-007]
- [ ] CHK003 Is the outcome for `@tags` on a recording specified for both a declared and an undeclared event? [Completeness, Spec §FR-006, User Story 4]
- [ ] CHK004 Are the id, profile, severity, line and message content of `unsourced-tag-value` specified? [Completeness, Spec §FR-008, User Story 2]
- [ ] CHK005 Are the shape and placement of tags in `parse -f json`, `parse` TOON and text, and `events` specified in every format? [Completeness, Spec §FR-009, §FR-010]
- [ ] CHK006 Are the documentation changes listed, file by file? [Completeness, Spec §FR-012]

## Clarity

- [ ] CHK007 Is it clear whether a tag value naming a name outside the field list is a parse error or a `validate` finding? [Clarity, Spec §FR-004, §FR-008]
- [ ] CHK008 Is "the fields a value reads" in the tag entity defined for both the single-name and the `sorted(...)` form? [Clarity, Spec §FR-009, §Key Entities]
- [ ] CHK009 Is the meaning of `sorted(...)` stated without depending on how a store implements it? [Clarity, Spec §FR-005, §Assumptions]
- [ ] CHK010 Is the minimum number of arguments to `sorted(...)` stated? [Clarity, Spec §FR-004]

## Consistency

- [ ] CHK011 Do the recorded clarifications, the user stories and the functional requirements agree on every one of the seven decisions? [Consistency, Spec §Clarifications]
- [ ] CHK012 Is the promise that an untagged model is unchanged consistent with the new `events` column and the conditional `parse` table? [Consistency, Spec §FR-010, §FR-011, §SC-004]
- [ ] CHK013 Do the reserved name `window` and the identifier and uniqueness rules leave room for #84 queries and #85 `@append(name)` as the issues write them? [Consistency, Spec §FR-002, §FR-003]

## Measurability

- [ ] CHK014 Can each success criterion be checked by a test without judgment? [Measurability, Spec §SC-001 to §SC-004]
- [ ] CHK015 Is the claim that no existing golden changes checkable against the guarantee goldens? [Measurability, Spec §SC-004]

## Scope

- [ ] CHK016 Is it explicit that boundaries, `in Name(key)`, the board and the diagrams do not change in #83? [Scope, Spec §FR-010, §Assumptions]
