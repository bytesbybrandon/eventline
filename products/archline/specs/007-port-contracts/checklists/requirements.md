# Requirements Checklist: Shared contract tests for archline's ports

**Purpose**: Test the quality of the requirements in spec.md before planning.
**Created**: 2026-12-22
**Feature**: [spec.md](../spec.md)

- [x] CHK001 Does every port the audit names (clock, ids, document codec at the storage boundary) have a suite, and is the codec's place inside the document store stated? [Completeness, Spec §Ports, §FR-001]
- [x] CHK002 Is every load and save outcome (empty, readable, undecodable, backend failure) given one result, with no case left to throw? [Completeness, Spec §Load and save results, §FR-003]
- [x] CHK003 Is the split between the codec's `BusinessError` rejections and the storage failure typed by spec 006 stated without defining a second error type? [Consistency, Spec §FR-004, §Assumptions]
- [x] CHK004 Does the safety layer assert only what every adapter can meet (no monotonic clock, no cross-instance id uniqueness for the counter)? [Clarity, Spec §US1 AC1, AC2]
- [x] CHK005 Is it clear which site and CLI paths move to the port and which stay outside it (share links, export, import, the `.dsl` read, stdout)? [Clarity, Spec §Edge Cases]
- [x] CHK006 Can "the site and CLI use the port" be checked mechanically, given the site has no unit tests? [Measurability, Spec §US2 AC8, §FR-008, §SC-003]
- [x] CHK007 Is the injection of backends consistent with the layer rules, so the dependency and product boundary tests pass unchanged? [Consistency, Spec §Ports, §FR-010]
- [x] CHK008 Are the recordings, exports and budget-block obligations stated as measurable outcomes? [Measurability, Spec §FR-010, §FR-011, §SC-004]
