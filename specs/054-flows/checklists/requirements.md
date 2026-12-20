# Requirements Checklist: flows

**Purpose**: Test whether the requirements for #34 are complete, clear and consistent before planning.
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the full grammar of a flow specified: name rule, optional description, step separators, line breaks and comments in the step list? [Completeness, Spec §FR-001, §Edge Cases] (Reviewer: FR-001 gives no name character rule, says nothing on trailing commas, on whether `{` must be on the flow's line, or on a flow named `from`.)
- [ ] CHK002 Is every old meaning of the word `flow` that must keep working listed? [Completeness, Spec §FR-001, §Edge Cases] (Reviewer: the Edge Cases omit `flow @annotation -> ...` and `flow` followed by a line break, and FR-001's "a name on the same line" would capture `flow from [View] -> ...`, which the Edge Cases keep as a policy, so FR-001 needs the `from [` exclusion that `worker` and `readmodel` have.)
- [ ] CHK003 Are the fields of a flow and of each step in `parse -f json` fully specified, including when `context` is left out? [Completeness, Spec §FR-007, §User Story 2] (Reviewer: User Story 2 and FR-007 do not say what `kind` and `context` hold for an unknown or ambiguous step, nor whether a flow without a description omits `description` or sets it to null.)
- [ ] CHK004 Are the columns and placement of the `parse` flows table in TOON and text specified? [Completeness, Spec §FR-008] (Reviewer: FR-008 names the columns but not where the flows table sits among the other `parse` tables, nor how `steps` is written in one cell.)
- [ ] CHK005 Are the rule ids, their categories and the text of each finding specified, for unknown, ambiguous, gap and "nothing triggers" cases? [Completeness, Spec §FR-004, §FR-005, §FR-006] (Reviewer: FR-004 to FR-006 name no rule ids or categories, give no message text for the unknown and ambiguous cases, and the catalogue needs both.)
- [ ] CHK006 Is every place the new diagram kind must reach listed: `KINDS`, `@link to=`, `linkMap`, the playground picker, `diagrams` and the "nothing to draw" error? [Completeness, Spec §FR-011, §FR-012] (Reviewer: FR-011 says "everywhere they are listed" but names neither `NAMES` in `lib/diagram/kinds.js`, the new error code that `SKIPPED` in `lib/diagram/links.js` and `runAll` in `lib/commands/diagram.js` must skip, nor the box ids a `node=` on the flow diagram would use.)
- [x] CHK007 Is every file that states the 64,000-byte budget named for the raise to 66,000? [Completeness, Spec §FR-014]

## Clarity

- [ ] CHK008 Is "connects" defined for every pair of step kinds (command, read model, policy) in both directions, with no pair left to guess? [Clarity, Spec §Clarifications, §FR-005] (Reviewer: Clarifications leave read model to command through a `from [A]` automation, events a policy records directly with `-> worker -> [events]`, policy to policy, read model to read model, timer and `from`-triggered policy steps, and whether an event another context does not publish still connects, all to guess.)
- [ ] CHK009 Is it clear when the "nothing triggers X" message replaces "nothing connects A to X"? [Clarity, Spec §FR-005] (Reviewer: FR-005 does not define "leads to" (does an actor or a timer trigger a step?) or say whether "nothing triggers" replaces the gap finding or is reported with it.)
- [ ] CHK010 Is it clear what the flow diagram labels an arrow with when several events or policies connect the same two steps? [Clarity, Spec §FR-011] (Reviewer: FR-011 says an arrow is labelled with "the event or policy" but not what it shows when several events or policies connect the same pair.)
- [ ] CHK011 Is it clear which boxes the playground highlights, and whether policy processors between steps count as connecting boxes? [Clarity, Spec §FR-013, §User Story 4] (Reviewer: FR-013 and User Story 4 name step boxes and event boxes only, so a connecting policy's processor box, a read model a policy reads between steps, and board repeats are left undecided.)

## Consistency

- [ ] CHK012 Are the edge cases (one step, empty flow, repeated step, command written in several blocks, unnamed policy) consistent with FR-001 to FR-005? [Consistency, Spec §Edge Cases] (Reviewer: the edge case "a command written in several blocks is one command" meets FR-004's "matches more than one element", since `model.commands` holds one entry per block, and the spec does not say whether `go` in two contexts is one command or ambiguous.)
- [x] CHK013 Is the #51 compatibility rule (model-wide resolution, error only when ambiguous) consistent with FR-004 and the ambiguity edge cases? [Consistency, Spec §Compatibility with #51]
- [x] CHK014 Does every diagram requirement respect the one rule that a diagram draws only what the model states, with gaps left undrawn? [Consistency, Spec §FR-011, §User Story 3]

## Measurability

- [x] CHK015 Can SC-001 to SC-004 each be checked by a test or a measured number, including the unchanged goldens and the bench threshold? [Measurability, Spec §Success Criteria]
- [ ] CHK016 Is the formatter requirement testable through a named fixture that holds a multi-line flow? [Measurability, Spec §FR-010] (Reviewer: FR-010 asks for "a fixture" but names none, nor the acceptance test that must cover it.)
