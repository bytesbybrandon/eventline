# Requirements Checklist: export notes and Mermaid escaping

**Purpose**: Test whether the requirements for #145 and #146 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is every note kind that travels named, for both command boxes and read model boxes? [Completeness, Spec §FR-001]
- [x] CHK002 Is the place of the note lines in the Mermaid and DOT label specified for both formats, including how each format breaks lines and that Mermaid lines sit outside the `<i>` wrapper? [Completeness, Spec §FR-003]
- [x] CHK003 Is the order of the note lines relative to the refusal lines fully specified? [Completeness, Spec §FR-003, §Clarifications]
- [x] CHK004 Is every Mermaid label kind that gets the new escaping listed, in the event model and the system diagrams? [Completeness, Spec §FR-006]
- [x] CHK005 Is the real-renderer check specified, with the Mermaid version, the characters to test and where the result is recorded? [Completeness, Spec §FR-006, §Clarifications]
- [x] CHK006 Are the documentation, bundle budget and performance budget requirements stated? [Completeness, Spec §FR-010, §FR-012]

## Clarity

- [x] CHK007 Are the length caps stated as numbers, and is it clear the text formats add no cap of their own and do not wrap `checks`? [Clarity, Spec §FR-002, §FR-004]
- [x] CHK008 Is the escaping order (`#` first, then `<`, `>`, `&`, then `"`) unambiguous, so that no code is escaped twice? [Clarity, Spec §FR-006, §Edge Cases]
- [x] CHK009 Is it clear which text is escaped and which markup eventline writes stays unescaped, including click hrefs and titles? [Clarity, Spec §FR-007]

## Consistency

- [x] CHK010 Does the note order in Mermaid and DOT agree with the SVG order in `noteLines` as described in Today's behavior? [Consistency, Spec §FR-003, §Today's behavior]
- [x] CHK011 Do the acceptance scenarios use the numeric codes the clarification chose, with no leftover named codes outside the quoted input? [Consistency, Spec §US2, §FR-006]
- [ ] CHK012 Do the byte-identical requirement, the unchanged goldens and the DOT-unchanged requirement agree with each other and with what the goldens store? [Consistency, Spec §FR-005, §FR-008, §FR-009, §Today's behavior] (Reviewer: FR-005 and the first Edge Case say a box with no notes stays byte-identical in Mermaid, but FR-006 changes no-note nodes and arrows such as `payment-webhook` `n2`, `rate-limiter` `n7` and the `billing` arrow `InvoicesPage > Open button`; only SC-003 carries the escaping carve-out.)
- [x] CHK013 Are the overlaps with #64, #66, #67 and #68 stated consistently with the label order and scope? [Consistency, Spec §FR-003, §Assumptions]

## Measurability

- [ ] CHK014 Can each success criterion be checked by running the CLI, a test or the recorded renderer check without judgment? [Measurability, Spec §SC-001 to §SC-004] (Reviewer: SC-004 says all existing tests pass, but `test/append-condition.test.js` line 118 asserts the Mermaid export has no `retry 3` and must change, while the three files SC-004 names keep every exact string.)
- [ ] CHK015 Do the test requirements name the models and label kinds precisely enough to write the tests from them? [Measurability, Spec §FR-011] (Reviewer: FR-011 asks for one label of each kind in "one system diagram" without naming it, yet only `containers` and `deployment` have groups and no system diagram has refusal or note lines.)
