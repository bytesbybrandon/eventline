# Requirements Checklist: tag queries

**Purpose**: Test whether the requirements for #84 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the full syntax of a tag reference in an `on [...]` fact specified, including the `#` marker, its value, and how it sits beside plain arguments, `window:`, `*` and `as alias`? [Completeness, Spec §FR-001, User Story 1] (Reviewer: §FR-001 does not say whether a `#name: value` may sit in any position among plain arguments and `window:`, or whether space is allowed after `#`; the order is only shown by example.)
- [ ] CHK002 Is every parse error the feature adds listed with its trigger and the line it names? [Completeness, Spec §FR-001, §FR-002, Edge Cases] (Reviewer: §FR-001 and Edge Cases cover read model sources and a policy's `from [...]` but not a command's own `from [...]`, and no parse error is listed for a `#` name that is not a valid tag name.)
- [x] CHK003 Are the id, profile, severity, line, message content and repeat count of `unknown-tag-query` and `unsourced-tag-query` specified? [Completeness, Spec §FR-006, User Story 3]
- [x] CHK004 Is the set of command inputs a query value may read defined, including what does not count? [Completeness, Spec §FR-006, Clarifications]
- [x] CHK005 Are the shape and placement of a fact's tags in `parse -f json` specified, and is it stated which other outputs do not change? [Completeness, Spec §FR-003, §FR-007]
- [ ] CHK006 Are the documentation changes listed, file by file? [Completeness, Spec §FR-010, §FR-011] (Reviewer: §FR-011 misses that `docs/LANGUAGE.md` also says the board does not draw tags yet, which the board label in §FR-008 makes false, and the DCB row of the table in `docs/EVENT-MODELING.md` that names only `in Boundary(key)`.)

## Clarity

- [x] CHK007 Is the meaning of several tags in one fact and of several facts in one `on [...]` stated without depending on how a store implements it? [Clarity, Spec §FR-004, §Assumptions]
- [ ] CHK008 Is it clear what `args` holds after the tag references are taken out, including spacing and order of what remains? [Clarity, Spec §FR-003] (Reviewer: §FR-003 says `args` keeps the remaining plain arguments and window but not that they keep written order or how they are rejoined, such as `targetId, window: 1d` with `, `.)
- [x] CHK009 Is the board label form for a tag query given exactly, including its order with `*`, window and alias and how several facts on one arrow join? [Clarity, Spec §FR-008, User Story 4]

## Consistency

- [ ] CHK010 Do the query tag value forms and the tag name rules match #83's declaration rules, including the reserved name `window`? [Consistency, Spec §FR-002] (Reviewer: §FR-002 matches #83's value forms and reserves `window`, but does not state the tag name character rule of #83 for the name after `#`.)
- [ ] CHK011 Are the rules for `in Name(key)` combined with tag queries consistent between User Story 2, §FR-005 and the `command-boundary` rule? [Consistency, Spec §FR-005] (Reviewer: §FR-005 changes when `command-boundary` fires but does not update that rule's catalogue reason and fix or its message, which still say only add in BoundaryName(key), and leaves the `boundaries` rule saying commands have no stated consistency scope for a model with tag queries and no boundary.)
- [ ] CHK012 Is the tag query entity's `{ name, expr, fields }` shape consistent with #83's tag entity, including how `fields` lists names that are not command inputs? [Consistency, Spec §Key Entities, §FR-003] (Reviewer: Key Entities says `expr` is the value as written, while #83 normalizes `sorted(...)` to `, ` spacing, and it does not say `fields` drops repeats as #83's does.)

## Coverage and measurability

- [ ] CHK013 Is the byte for byte unchanged requirement for models without tag queries stated for every command, format, diagram and guarantee golden, and is it testable? [Measurability, Spec §FR-009, SC-004] (Reviewer: §FR-009 says every command is unchanged, but §FR-010 adds two catalogue rules, so `rules` output and `docs/RULES.md` change for every model.)
- [x] CHK014 Are the edge cases for a plain (non `*`) fact with tags, a bare `#name`, and several event types each tied to an expected outcome? [Coverage, Edge Cases]
- [x] CHK015 Does the spec state what #85 may rely on from this query shape, and does it avoid deciding #85's questions? [Coverage, Spec §Constraints for later tickets]
