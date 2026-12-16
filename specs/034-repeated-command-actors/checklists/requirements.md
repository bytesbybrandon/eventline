# Requirements Checklist: repeated command actors

**Purpose**: Test whether the requirements for #62 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec state how a repeated name is drawn in every event model output (SVG, Mermaid, DOT and the playground board)? [Completeness, Spec §FR-002]
- [x] CHK002 Is every place that looks a command up by name listed for the one command identity (board, dataflow, links, policy targets, `deps`, rules)? [Completeness, Spec §FR-005]
- [x] CHK003 Are the new rule's id, severity, rule sets and message contents specified? [Completeness, Spec §FR-004, §SC-003]
- [x] CHK004 Are the docs and generated rule docs that must change named? [Completeness, Spec §FR-008]
- [x] CHK005 Is what happens to each declaration's annotations (such as `@planned`, `@slice`, `@trigger`) on a shared command specified? [Completeness, Spec §Edge Cases]
- [ ] CHK006 Is the behaviour of a shared command whose declarations sit in different boundaries, or mix an external caller with a person, specified? [Completeness, Spec §Edge Cases] (Reviewer: Spec §FR-006 says the box sits in its first declaration's boundary "as the board does today", but `commandGroups` takes the first declaration that has a boundary, so the two disagree when the first declaration has none.)

## Clarity

- [x] CHK007 Is "distinct caller" defined, including actors that differ only by case? [Clarity, Spec §FR-001]
- [ ] CHK008 Is the `@<actor-slug>` id form defined precisely enough to compute, including slug collisions between two callers? [Clarity, Spec §FR-006] (Reviewer: Spec §FR-006 adds `-2`, `-3`, but a later caller literally named `a-b-2` (which parses) slugs to the same id as the suffixed `a-b` collision, and the spec does not say which wins.)
- [x] CHK009 Is it clear when a caller's trigger arrow shows its own parameters and when it does not? [Clarity, Spec §FR-004]
- [x] CHK010 Is "differing parameter list" defined (names only, order, types, defaults)? [Clarity, Spec §FR-004]

## Consistency

- [x] CHK011 Do the board, dataflow and link index requirements use the same ids, so a link between diagrams still lands on a box? [Consistency, Spec §FR-005, §FR-006, User Story 3]
- [x] CHK012 Is the shared-command answer consistent with the documented same-actor repeated block and with #51's scoping proposal? [Consistency, Spec §FR-009, §Assumptions, §Clarifications]
- [x] CHK013 Do the acceptance scenarios agree with the functional requirements on the outcome for identical and differing parameter lists? [Consistency, User Story 2, Spec §FR-004]

## Measurability

- [x] CHK014 Can "unchanged for models without repeats" be checked objectively, with the set of models named? [Measurability, Spec §SC-002]
- [x] CHK015 Are the performance and bundle-size limits stated with numbers and a way to measure them? [Measurability, Spec §FR-010, §SC-004]
