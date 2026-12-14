# Requirements Checklist: tag queries

**Purpose**: Test whether the requirements for #84 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the full syntax of a tag reference in an `on [...]` fact specified, including the `#` marker, its value, and how it sits beside plain arguments, `window:`, `*` and `as alias`? [Completeness, Spec §FR-001, User Story 1]
- [ ] CHK002 Is every parse error the feature adds listed with its trigger and the line it names? [Completeness, Spec §FR-001, §FR-002, Edge Cases]
- [ ] CHK003 Are the id, profile, severity, line, message content and repeat count of `unknown-tag-query` and `unsourced-tag-query` specified? [Completeness, Spec §FR-006, User Story 3]
- [ ] CHK004 Is the set of command inputs a query value may read defined, including what does not count? [Completeness, Spec §FR-006, Clarifications]
- [ ] CHK005 Are the shape and placement of a fact's tags in `parse -f json` specified, and is it stated which other outputs do not change? [Completeness, Spec §FR-003, §FR-007]
- [ ] CHK006 Are the documentation changes listed, file by file? [Completeness, Spec §FR-010, §FR-011]

## Clarity

- [ ] CHK007 Is the meaning of several tags in one fact and of several facts in one `on [...]` stated without depending on how a store implements it? [Clarity, Spec §FR-004, §Assumptions]
- [ ] CHK008 Is it clear what `args` holds after the tag references are taken out, including spacing and order of what remains? [Clarity, Spec §FR-003]
- [ ] CHK009 Is the board label form for a tag query given exactly, including its order with `*`, window and alias and how several facts on one arrow join? [Clarity, Spec §FR-008, User Story 4]

## Consistency

- [ ] CHK010 Do the query tag value forms and the tag name rules match #83's declaration rules, including the reserved name `window`? [Consistency, Spec §FR-002]
- [ ] CHK011 Are the rules for `in Name(key)` combined with tag queries consistent between User Story 2, §FR-005 and the `command-boundary` rule? [Consistency, Spec §FR-005]
- [ ] CHK012 Is the tag query entity's `{ name, expr, fields }` shape consistent with #83's tag entity, including how `fields` lists names that are not command inputs? [Consistency, Spec §Key Entities, §FR-003]

## Coverage and measurability

- [ ] CHK013 Is the byte for byte unchanged requirement for models without tag queries stated for every command, format, diagram and guarantee golden, and is it testable? [Measurability, Spec §FR-009, SC-004]
- [ ] CHK014 Are the edge cases for a plain (non `*`) fact with tags, a bare `#name`, and several event types each tied to an expected outcome? [Coverage, Edge Cases]
- [ ] CHK015 Does the spec state what #85 may rely on from this query shape, and does it avoid deciding #85's questions? [Coverage, Spec §Constraints for later tickets]
