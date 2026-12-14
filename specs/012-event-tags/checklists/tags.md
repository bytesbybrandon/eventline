# Requirements Checklist: event tags

**Purpose**: Test whether the requirements for #83 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the full syntax of a tag list specified, including its position after the field list and the bare-name shorthand? [Completeness, Spec §FR-001] (Reviewer: §FR-001 does not say whether `@tags` may sit on the next line, repeat, be empty as `@tags()`, or sit beside other annotations on a declaration, and §FR-002 never defines which identifier form a tag name uses.)
- [ ] CHK002 Is every parse error the feature adds listed with its trigger and the line it names? [Completeness, Spec §FR-002, §FR-003, §FR-004, §FR-007] (Reviewer: §FR-003 does not say which line the `window` error names, and no requirement lists the error for a tag name that is not an identifier, for an empty `@tags()` or for a repeated `@tags`.)
- [x] CHK003 Is the outcome for `@tags` on a recording specified for both a declared and an undeclared event? [Completeness, Spec §FR-006, User Story 4]
- [x] CHK004 Are the id, profile, severity, line and message content of `unsourced-tag-value` specified? [Completeness, Spec §FR-008, User Story 2]
- [ ] CHK005 Are the shape and placement of tags in `parse -f json`, `parse` TOON and text, and `events` specified in every format? [Completeness, Spec §FR-009, §FR-010] (Reviewer: §FR-010 puts tags "on each declaration" in `parse -f json`, but that output has no declarations today, and it never says where on an event the tags sit or whether the `parse` table and `events` JSON use the joined string or the `{ name, expr, fields }` list.)
- [ ] CHK006 Are the documentation changes listed, file by file? [Completeness, Spec §FR-012] (Reviewer: §FR-012 omits `EVENTLINE-AXI.md`, which describes the `events` output that §FR-010 changes, and does not say what each named file must add beyond User Story 5's one line each.)

## Clarity

- [x] CHK007 Is it clear whether a tag value naming a name outside the field list is a parse error or a `validate` finding? [Clarity, Spec §FR-004, §FR-008]
- [ ] CHK008 Is "the fields a value reads" in the tag entity defined for both the single-name and the `sorted(...)` form? [Clarity, Spec §FR-009, §Key Entities] (Reviewer: §Key Entities says `fields` holds the declared fields a value reads while §FR-009 says the field names it reads, so it is unclear whether an unsourced name such as `matchId` appears in `fields`, and neither defines the list for each form or for a repeated argument.)
- [x] CHK009 Is the meaning of `sorted(...)` stated without depending on how a store implements it? [Clarity, Spec §FR-005, §Assumptions]
- [x] CHK010 Is the minimum number of arguments to `sorted(...)` stated? [Clarity, Spec §FR-004]

## Consistency

- [ ] CHK011 Do the recorded clarifications, the user stories and the functional requirements agree on every one of the seven decisions? [Consistency, Spec §Clarifications] (Reviewer: the seventh clarification gives `parse` a `tags` column in TOON and text and gives `events` no JSON change, while §FR-010 gives `parse` a separate table and `events` a JSON column, reconciled only in §Assumptions.)
- [ ] CHK012 Is the promise that an untagged model is unchanged consistent with the new `events` column and the conditional `parse` table? [Consistency, Spec §FR-010, §FR-011, §SC-004] (Reviewer: §FR-010 adds a `tags` column to `events` for every model, so an untagged model's `events` output changes, which contradicts §FR-011, User Story 1 scenario 2 and §SC-004, and `test/cli.test.js` pins the current header.)
- [ ] CHK013 Do the reserved name `window` and the identifier and uniqueness rules leave room for #84 queries and #85 `@append(name)` as the issues write them? [Consistency, Spec §FR-002, §FR-003] (Reviewer: §FR-002 leaves the identifier form open, and the Edge Cases let a tag share a field's name although fact arguments such as `x*(hashtag, window: 1h)` already name fields, so #84's `swiped-right*(swiperId)` could not tell a tag from a field.)

## Measurability

- [x] CHK014 Can each success criterion be checked by a test without judgment? [Measurability, Spec §SC-001 to §SC-004]
- [ ] CHK015 Is the claim that no existing golden changes checkable against the guarantee goldens? [Measurability, Spec §SC-004] (Reviewer: the claim in §SC-004 is checkable but fails as written, because §Key Entities gives every declaration a `tags` list and the guarantee goldens snapshot `declarations` and `events`, so `forms.json` changes unless an empty list is omitted.)

## Scope

- [x] CHK016 Is it explicit that boundaries, `in Name(key)`, the board and the diagrams do not change in #83? [Scope, Spec §FR-010, §Assumptions]
