# Requirements Checklist: append conditions

**Purpose**: Test whether the requirements for #85 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the full syntax of `@append(...)` specified, including the `#name` and bare name forms, several names, and an empty list? [Completeness, Spec §FR-001]
- [ ] CHK002 Is the full syntax of `@conflict(...)` specified, including both actions, the bound, and what is a parse error? [Completeness, Spec §FR-003, User Story 2] (Reviewer: §FR-003 does not say whether a bare `@conflict` or one with two actions, such as `@conflict(fail, retry=3)`, is a parse error.)
- [ ] CHK003 Is the default append condition defined for every kind of command: tag queries only, `in Name(key)` only, both, and neither? [Completeness, Spec §FR-002, User Story 3] (Reviewer: User Story 3 scenario 3 gives the `in Name(key)` only default as the boundary's events alone, while §FR-002 also includes every `on` fact, and §FR-003 applies `@conflict` to a default that a command with plain `on` facts and no boundary or tag query does not have.)
- [ ] CHK004 Are the id, profile, severity, line, message content and repeat count of `unknown-append-item` and `guard-outside-append` specified? [Completeness, Spec §FR-004, §FR-006] (Reviewer: §FR-004 does not say whether a command that reads nothing and writes `@append(x)` gets the per-name error, the reads-nothing error or both, nor whether `@append` and `@conflict` together on it give one error or two.)
- [ ] CHK005 Are the shape and placement of `append` and `conflict` in the parsed command and `parse -f json` specified, and is it stated which outputs do not change? [Completeness, Spec §FR-005, §FR-009] (Reviewer: §FR-005 does not say whether `limit` is a number or the string the annotation parser yields, nor whether `commands[].annotations` keeps the raw `append` and `conflict` entries beside the new keys.)
- [x] CHK006 Are the documentation changes listed file by file, including the Boundaries sentence that says the append condition is not yet part of the notation? [Completeness, Spec §FR-011]

## Clarity

- [ ] CHK007 Is the resolution order of a bare name (boundary, alias, event) stated so that every collision has exactly one outcome? [Clarity, Spec §FR-001, Edge Cases] (Reviewer: §FR-001 resolves a bare alias to "the fact with that alias", but nothing forbids two `on` facts with the same alias, so that collision has no single outcome.)
- [x] CHK008 Is the board note format given exactly for `@append` alone, `@conflict` alone and both? [Clarity, Spec §FR-007]
- [ ] CHK009 Is the `not in append` label suffix placed exactly relative to `*`, tags, window and alias, and is it clear which facts get it? [Clarity, Spec §FR-007, User Story 5] (Reviewer: §FR-007 does not say what marks a left-out fact whose event has no box, which today appears only in the `checks` note and has no decides-from label.)
- [x] CHK010 Is it clear how a guard is matched to an item (alias or event name, whole-word matching as `lagging-guard` does), and what a guard naming an event read by facts inside and outside the condition yields? [Clarity, Spec §FR-006, User Story 4]

## Consistency

- [x] CHK011 Do the default condition in §FR-002 and the "boundary or tag query" scope of `command-boundary` from #84 agree on which commands are protected? [Consistency, Spec §FR-002]
- [x] CHK012 Is the byte-for-byte promise in §FR-009 consistent with the board marking in §FR-007 and the parse output in §FR-005? [Consistency, Spec §FR-005, §FR-007, §FR-009]
- [ ] CHK013 Does the dating example satisfy every requirement it illustrates, including validating with only the accepted `guard-outside-append` finding? [Consistency, Spec User Story 1, §SC-001] (Reviewer: the dating fragment declares no actor `user`, so it also validates with an `unknown-actor` finding and does not meet §SC-001 as written.)

## Acceptance criteria and scope

- [ ] CHK014 Can every acceptance scenario be checked by a test without judging intent? [Measurability, User Stories 1 to 5] (Reviewer: User Story 1 scenario 2 and User Story 3 scenarios 2 and 3 assert the default condition, which §FR-005 keeps out of every output, so a test can only check them indirectly.)
- [x] CHK015 Are the out-of-scope parts stated: store evaluation of "after the read", read models in `from [...]`, bare-word guards and widening beyond what the command reads? [Scope, Spec §Assumptions, Clarifications, Edge Cases]
