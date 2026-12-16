# Requirements Checklist: repeated command actors

**Purpose**: Test whether the requirements for #62 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec state how a repeated name is drawn in every event model output (SVG, Mermaid, DOT and the playground board)? [Completeness, Spec §FR-002] (Reviewer: Spec §FR-002 and User Story 1 do not say where a later caller's actor box sits (stacked in the command's column or in its own column), nor which slice it joins.)
- [x] CHK002 Is every place that looks a command up by name listed for the one command identity (board, dataflow, links, policy targets, `deps`, rules)? [Completeness, Spec §FR-005]
- [x] CHK003 Are the new rule's id, severity, rule sets and message contents specified? [Completeness, Spec §FR-004, §SC-003]
- [x] CHK004 Are the docs and generated rule docs that must change named? [Completeness, Spec §FR-008]
- [ ] CHK005 Is what happens to each declaration's annotations (such as `@planned`, `@slice`, `@trigger`) on a shared command specified? [Completeness, Spec §Edge Cases] (Reviewer: Edge Cases lists `@planned` but no requirement says how per-declaration annotations combine on the shared box, and `commandGroups` today spreads them so one `@planned` makes the whole command planned, while docs/LANGUAGE.md says each block keeps its own `@slice`.)
- [ ] CHK006 Is the behaviour of a shared command whose declarations sit in different boundaries, or mix an external caller with a person, specified? [Completeness, Spec §Edge Cases] (Reviewer: Edge Cases lists both cases with no outcome: the board slice type (translation or state change) comes from one actor and `boundaryGroups` can put the one `cmd:<name>` box in only one boundary group.)

## Clarity

- [x] CHK007 Is "distinct caller" defined, including actors that differ only by case? [Clarity, Spec §FR-001]
- [ ] CHK008 Is the `@<actor-slug>` id form defined precisely enough to compute, including slug collisions between two callers? [Clarity, Spec §FR-006] (Reviewer: Spec §FR-006 does not handle slug collisions, and distinct callers `a_b` and `a-b` (both parse today) both slug to `a-b` and would get the same `actor:<name>@a-b` id.)
- [ ] CHK009 Is it clear when a caller's trigger arrow shows its own parameters and when it does not? [Clarity, Spec §FR-004] (Reviewer: Spec §FR-004 does not say how the parameters combine with the existing `@trigger` arrow label, nor where the second list shows when the same actor writes two lists and so has only one actor box.)
- [ ] CHK010 Is "differing parameter list" defined (names only, order, types, defaults)? [Clarity, Spec §FR-004] (Reviewer: Spec §FR-004 never says whether the comparison is on parameter names (`params`) or on `paramDefs` with types and defaults, or whether order matters.)

## Consistency

- [x] CHK011 Do the board, dataflow and link index requirements use the same ids, so a link between diagrams still lands on a box? [Consistency, Spec §FR-005, §FR-006, User Story 3]
- [ ] CHK012 Is the shared-command answer consistent with the documented same-actor repeated block and with #51's scoping proposal? [Consistency, Spec §FR-009, §Assumptions, §Clarifications] (Reviewer: Edge Cases says the behaviour must not contradict #51's proposal, yet #51 makes two definitions of one name in one context a parse error and the Clarifications and §FR-009 overrule that for commands, so the Edge Cases line contradicts the recorded decision.)
- [x] CHK013 Do the acceptance scenarios agree with the functional requirements on the outcome for identical and differing parameter lists? [Consistency, User Story 2, Spec §FR-004]

## Measurability

- [ ] CHK014 Can "unchanged for models without repeats" be checked objectively, with the set of models named? [Measurability, Spec §SC-002] (Reviewer: Spec §SC-002 says the docs contain no command name repeated across actors, but docs/ACTORS.md has `user -> makeRequest(resourceId)` and `admin -> makeRequest(resourceId)` in one model.)
- [x] CHK015 Are the performance and bundle-size limits stated with numbers and a way to measure them? [Measurability, Spec §FR-010, §SC-004]
