# Requirements Checklist: command responses

**Purpose**: Test whether the requirements for #87 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the full syntax of `@returns(...)` specified, including event alternatives, shape alternatives, the `|` separator, the shape's fields and its `from event`? [Completeness, Spec §FR-001]
- [ ] CHK002 Is every malformed form that is a parse error listed, including an empty list, an empty alternative, a shape without `from` or fields, and a repeated `@returns`? [Completeness, Spec §FR-002]
- [ ] CHK003 Is what the caller receives defined for every outcome: a branch that records one alternative, several, none, a refusal, and a failed write under each `@conflict` form? [Completeness, Spec §FR-003, User Story 2]
- [ ] CHK004 Are the id, profile, severity, line, message content and repeat count of `unknown-return` and `unsourced-return-field` specified, including how they interact on one alternative? [Completeness, Spec §FR-005, §FR-006]
- [ ] CHK005 Are the shape and placement of `returns` in the parsed command and `parse -f json` specified, and is it stated that `annotations` keeps no raw entry? [Completeness, Spec §FR-004]
- [ ] CHK006 Are the documentation changes listed file by file, including the `returns` column in `EVENTLINE-AXI.md`? [Completeness, Spec §FR-011]

## Clarity

- [ ] CHK007 Is it stated exactly what counts as a source of a returned field: plain and computed recording fields, a recording with no field list, and `--[always]-->` recordings? [Clarity, Spec §FR-006, Edge Cases]
- [ ] CHK008 Are the board note text and its position among the other command notes given exactly, including how a shape is shown? [Clarity, Spec §FR-007, User Story 4]
- [ ] CHK009 Is it clear when the `returns` column appears in `triggers` and `commands`, where it sits, and what read model rows and rows without a response show? [Clarity, Spec §FR-008, User Story 4]
- [ ] CHK010 Is it clear how `@returns` on a read model, policy or boundary is treated, and that `@query(returns=...)` keeps its meaning? [Clarity, Spec §FR-004, Edge Cases]

## Consistency

- [ ] CHK011 Is the byte-for-byte promise in §FR-009 consistent with the conditional columns in §FR-008, the board note in §FR-007 and the parse output in §FR-004? [Consistency, Spec §FR-004, §FR-007, §FR-008, §FR-009]
- [ ] CHK012 Is the treatment of a command written twice consistent across the board, `triggers` and `commands`? [Consistency, Spec Edge Cases, §FR-007, §FR-008]
- [ ] CHK013 Does the dating example satisfy every requirement it illustrates, including validating with only the accepted `guard-outside-append` finding? [Consistency, Spec User Story 1, §SC-001]

## Acceptance criteria and scope

- [ ] CHK014 Can every acceptance scenario be checked by a test without judging intent? [Measurability, User Stories 1 to 5]
- [ ] CHK015 Are the out-of-scope parts stated: reject payloads, transport encoding, what a policy does with a response, and `then returns` in step scenarios? [Scope, Spec §Assumptions, Edge Cases]
