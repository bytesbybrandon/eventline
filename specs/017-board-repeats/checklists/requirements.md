# Requirements Checklist: board repeats

**Purpose**: Test whether the requirements for #106 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is it specified, for every edge kind (`triggers`, `tree`, `emits`, `projects`, `reads`, `invokes`, `decides`), whether a backward instance gets a source-side repeat, a target-side repeat, or cannot occur? [Completeness, Spec §FR-001, §Clarifications]
- [ ] CHK002 Are every field of a repeat node and every attribute of its SVG group specified, including what it does not carry (DOM id, notes, ranges)? [Completeness, Spec §FR-002, §FR-004]
- [ ] CHK003 Is the column placement specified for both sides, including what happens when the cell is taken and when several repeats feed one target? [Completeness, Spec §FR-003, §Edge Cases]
- [ ] CHK004 Is every consumer of the board graph named with how it treats repeats (SVG counts, `boardToGraph`, links, boundary groups, slices, `pruneBoard`, playground)? [Completeness, Spec §FR-005, §FR-006, §FR-007, §FR-009, §FR-010]
- [ ] CHK005 Is every doc that describes backward arrows or the loop back named for update? [Completeness, Spec §FR-010, §FR-012]

## Clarity

- [ ] CHK006 Is the repeat's look (offset outline, sub-label form) defined precisely enough to draw and test it, including for dashed originals? [Clarity, Spec §FR-004, §Edge Cases]
- [ ] CHK007 Is "backward" defined by columns in a way that excludes the same-column return arrow and the tree and trigger arrows within one column? [Clarity, Spec §FR-001, §FR-008]
- [ ] CHK008 Is the playground behaviour for pointing, selecting, the caret and the readout each stated in a checkable way? [Clarity, Spec §FR-009, §US2]

## Consistency

- [ ] CHK009 Do the Q1 and Q2 answers agree on arrows into a processor, and does §FR-001 follow them? [Consistency, Spec §Clarifications, §FR-001]
- [ ] CHK010 Is the unchanged link count in §FR-005 consistent with one-for-one replacement and with no connector between a repeat and its original? [Consistency, Spec §FR-005, §FR-001]
- [ ] CHK011 Is the shared-worker case, where results stay on the original box, consistent with the "every arrow runs forward" outcome? [Consistency, Spec §Edge Cases, §SC-003]

## Coverage and edge cases

- [ ] CHK012 Are repeats of dashed originals (assumed, declared, implied, not declared, not modeled) covered? [Coverage, Spec §Edge Cases]
- [ ] CHK013 Are loops among commands and `showUnused: false` covered? [Coverage, Spec §Edge Cases]
- [ ] CHK014 Are the cases with no example (processor invoking an earlier command, shared worker) given a way to be tested? [Coverage, Spec §Assumptions]

## Measurability and scope

- [ ] CHK015 Are the expected golden and site changes bounded so an unexpected change would be noticed? [Measurability, Spec §SC-001, §SC-004, §FR-011]
- [ ] CHK016 Are the out-of-scope items (#102 forward crossings, moving shared-worker results, other diagrams, the language) stated? [Scope, Spec §Out of scope]
