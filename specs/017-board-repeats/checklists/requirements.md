# Requirements Checklist: board repeats

**Purpose**: Test whether the requirements for #106 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is it specified, for every edge kind (`triggers`, `tree`, `emits`, `projects`, `reads`, `invokes`, `decides`), whether a backward instance gets a source-side repeat, a target-side repeat, or cannot occur? [Completeness, Spec §FR-001, §Clarifications] (Reviewer: a command's `emits` into an event owned by an earlier command (hangBranch) runs backward but appears in no scenario or answer, Q2 limits `emits` to processors, and `tree` and actor `triggers` are never stated as unable to occur, §FR-001, §Clarifications.)
- [ ] CHK002 Are every field of a repeat node and every attribute of its SVG group specified, including what it does not carry (DOM id, notes, ranges)? [Completeness, Spec §FR-002, §FR-004] (Reviewer: FR-004 never states the repeat's `data-id`, `data-kind` and `data-label`, which only §Assumptions mentions, and FR-002 omits `planned`, `indent`, `owner` and `slice`, §FR-002, §FR-004.)
- [ ] CHK003 Is the column placement specified for both sides, including what happens when the cell is taken and when several repeats feed one target? [Completeness, Spec §FR-003, §Edge Cases] (Reviewer: `next()` returns the target's own column without inserting when the repeat's lane is free there, which contradicts "a column inserted just left of the target" shared across lanes, §FR-003.)
- [ ] CHK004 Is every consumer of the board graph named with how it treats repeats (SVG counts, `boardToGraph`, links, boundary groups, slices, `pruneBoard`, playground)? [Completeness, Spec §FR-005, §FR-006, §FR-007, §FR-009, §FR-010] (Reviewer: `inventory` in links.js is built from `buildBoard` nodes, so repeat ids would enter it and pass `@link` node validation, which contradicts FR-006, and the playground's issue badges and `focusIssue` are not addressed, §FR-006, §FR-009.)
- [ ] CHK005 Is every doc that describes backward arrows or the loop back named for update? [Completeness, Spec §FR-010, §FR-012] (Reviewer: the ARCHITECTURE board section has no loop-back text to replace, EVENTLINE-AXI.md "Order on the board" and the code comments in `placeReads` and `boardEdge` are not named, and the docs-steward refresh is not required, §FR-010, §FR-012.)

## Clarity

- [ ] CHK006 Is the repeat's look (offset outline, sub-label form) defined precisely enough to draw and test it, including for dashed originals? [Clarity, Spec §FR-004, §Edge Cases] (Reviewer: the command shape in svg.js already draws an offset second outline, so a repeated command looks like any command, and the offset size and direction are not given, §FR-004.)
- [x] CHK007 Is "backward" defined by columns in a way that excludes the same-column return arrow and the tree and trigger arrows within one column? [Clarity, Spec §FR-001, §FR-008]
- [ ] CHK008 Is the playground behaviour for pointing, selecting, the caret and the readout each stated in a checkable way? [Clarity, Spec §FR-009, §US2] (Reviewer: the readout's "Fed by" and "Read by" lists for grouped copies and which id the playground keeps as the selection after a redraw are not stated, §FR-009.)

## Consistency

- [x] CHK009 Do the Q1 and Q2 answers agree on arrows into a processor, and does §FR-001 follow them? [Consistency, Spec §Clarifications, §FR-001]
- [x] CHK010 Is the unchanged link count in §FR-005 consistent with one-for-one replacement and with no connector between a repeat and its original? [Consistency, Spec §FR-005, §FR-001]
- [x] CHK011 Is the shared-worker case, where results stay on the original box, consistent with the "every arrow runs forward" outcome? [Consistency, Spec §Edge Cases, §SC-003]

## Coverage and edge cases

- [x] CHK012 Are repeats of dashed originals (assumed, declared, implied, not declared, not modeled) covered? [Coverage, Spec §Edge Cases]
- [x] CHK013 Are loops among commands and `showUnused: false` covered? [Coverage, Spec §Edge Cases]
- [x] CHK014 Are the cases with no example (processor invoking an earlier command, shared worker) given a way to be tested? [Coverage, Spec §Assumptions]

## Measurability and scope

- [ ] CHK015 Are the expected golden and site changes bounded so an unexpected change would be noticed? [Measurability, Spec §SC-001, §SC-004, §FR-011] (Reviewer: the spec does not list which goldens change and does not name the existing tests in test/diagram.test.js that assert the back loop and look up the `view:TierLimit` read edge, §FR-011, §SC-004.)
- [x] CHK016 Are the out-of-scope items (#102 forward crossings, moving shared-worker results, other diagrams, the language) stated? [Scope, Spec §Out of scope]
