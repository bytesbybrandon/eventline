# Requirements Checklist: flows

**Purpose**: Test whether the requirements for #34 are complete, clear and consistent before planning.
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the full grammar of a flow specified: name rule, optional description, step separators, line breaks and comments in the step list? [Completeness, Spec §FR-001, §Edge Cases]
- [x] CHK002 Is every old meaning of the word `flow` that must keep working listed? [Completeness, Spec §FR-001, §Edge Cases]
- [x] CHK003 Are the fields of a flow and of each step in `parse -f json` fully specified, including when `context` is left out? [Completeness, Spec §FR-007, §User Story 2]
- [x] CHK004 Are the columns and placement of the `parse` flows table in TOON and text specified? [Completeness, Spec §FR-008]
- [x] CHK005 Are the rule ids, their categories and the text of each finding specified, for unknown, ambiguous, gap and "nothing triggers" cases? [Completeness, Spec §FR-004, §FR-005, §FR-006]
- [x] CHK006 Is every place the new diagram kind must reach listed: `KINDS`, `@link to=`, `linkMap`, the playground picker, `diagrams` and the "nothing to draw" error? [Completeness, Spec §FR-011, §FR-012]
- [x] CHK007 Is every file that states the 64,000-byte budget named for the raise to 66,000? [Completeness, Spec §FR-014]

## Clarity

- [x] CHK008 Is "connects" defined for every pair of step kinds (command, read model, policy) in both directions, with no pair left to guess? [Clarity, Spec §Clarifications, §FR-005]
- [x] CHK009 Is it clear when the "nothing triggers X" message replaces "nothing connects A to X"? [Clarity, Spec §FR-005]
- [x] CHK010 Is it clear what the flow diagram labels an arrow with when several events or policies connect the same two steps? [Clarity, Spec §FR-011]
- [x] CHK011 Is it clear which boxes the playground highlights, and whether policy processors between steps count as connecting boxes? [Clarity, Spec §FR-013, §User Story 4]

## Consistency

- [ ] CHK012 Are the edge cases (one step, empty flow, repeated step, command written in several blocks, unnamed policy) consistent with FR-001 to FR-005? [Consistency, Spec §Edge Cases] (Reviewer: the edge case "a flow named `from` is not a flow" contradicts FR-001's shape `[ \t]+(?!from\s*\[)[A-Za-z_]`, which makes `flow from { a }` a flow named from; and FR-004 resolves only declared commands, so a command that exists only as a policy's `-> w -> cmd()` target, drawn as `cmd:<name>` on the board and present in billing, rate-limiter and twitter-pure, is reported as not a command.)
- [x] CHK013 Is the #51 compatibility rule (model-wide resolution, error only when ambiguous) consistent with FR-004 and the ambiguity edge cases? [Consistency, Spec §Compatibility with #51]
- [x] CHK014 Does every diagram requirement respect the one rule that a diagram draws only what the model states, with gaps left undrawn? [Consistency, Spec §FR-011, §User Story 3]

## Measurability

- [x] CHK015 Can SC-001 to SC-004 each be checked by a test or a measured number, including the unchanged goldens and the bench threshold? [Measurability, Spec §Success Criteria]
- [x] CHK016 Is the formatter requirement testable through a named fixture that holds a multi-line flow? [Measurability, Spec §FR-010]
