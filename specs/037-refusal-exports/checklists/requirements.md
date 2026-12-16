# Requirements Checklist: refusal exports

**Purpose**: Test whether the requirements for #64 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the refusal line notation fully specified, including its prefix, the word `if` and the guard separator? [Completeness, Spec §FR-001, §FR-003]
- [x] CHK002 Is the place of the refusal lines among the other command notes specified? [Completeness, Spec §FR-001]
- [x] CHK003 Is the Mermaid and DOT form specified for both formats, including where the lines sit in the node label and how each format breaks lines? [Completeness, Spec §FR-004]
- [x] CHK004 Is the treatment of a code produced only by the default route, and of a code produced by a guard and the default route, specified? [Completeness, Spec §FR-003, §Edge Cases]
- [x] CHK005 Is the gathering order specified for a command box shared by several declarations and actors? [Completeness, Spec §FR-002, §Edge Cases]
- [x] CHK006 Are the documentation, bundle budget and performance budget requirements stated? [Completeness, Spec §FR-012, §FR-014]

## Clarity

- [x] CHK007 Are the length caps stated as numbers, with what the 60-character count includes and what is never cut? [Clarity, Spec §FR-008]
- [x] CHK008 Is it clear that guards are compared by full text before clipping, so clipped-equal guards stay distinct? [Clarity, Spec §FR-007]
- [x] CHK009 Is "refusal" defined so that it is unambiguous that it records nothing and never becomes a node or arrow? [Clarity, Spec §Key Entities, §FR-005]

## Consistency

- [x] CHK010 Do the refusal conventions (` · ` separator, `default` last, ` · …` cut) agree with #63's event route conventions? [Consistency, Spec §FR-003, §FR-008]
- [x] CHK011 Are the scope limits consistent: only refusal lines reach Mermaid and DOT, other notes are left to #145? [Consistency, Spec §FR-004, §Clarifications]
- [x] CHK012 Do the byte-identical requirement and the list of changed goldens agree with the measured set of refusing models? [Consistency, Spec §FR-006, §FR-011, §Today's behavior]

## Measurability

- [x] CHK013 Can each success criterion be checked by running the CLI or a test without judgment? [Measurability, Spec §SC-001 to §SC-004]
- [x] CHK014 Do the acceptance scenarios name exact expected text for the issue's model in every format? [Measurability, Spec §US1, §US2]
- [x] CHK015 Does the test requirement cover multiple refusals plus a normal event branch in every format, as the issue asks? [Coverage, Spec §FR-013]
