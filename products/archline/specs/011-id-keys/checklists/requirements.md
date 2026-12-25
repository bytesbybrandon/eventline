# Requirements Checklist: Key services, workers and actors by @id

**Purpose**: Test the quality of the requirements in spec.md before implementation.
**Created**: 2026-12-24
**Feature**: [spec.md](../spec.md)

- [x] CHK001 Does the spec state what already works (`#id` reading on every line) apart from what is new (keys), verified against the code? [Accuracy, Spec §What exists today]
- [x] CHK002 Is every decision reversible and listed for the owner? [Completeness, Spec §Decisions]
- [x] CHK003 Is every seam that turns a name into a service or worker key named? [Completeness, Spec §FR-002, Plan §Design]
- [x] CHK004 Is the run line key form fixed so `computeKey` and `runKey` agree? [Consistency, Spec §FR-004, D7]
- [x] CHK005 Are the recording changes listed by scenario with their item? [Measurability, Spec §FR-007, Appendix]
- [x] CHK006 Is "names keep working" testable for models without ids? [Measurability, Spec §FR-006, User Story 3]
- [x] CHK007 Is the no-migration rule stated? [Completeness, Spec §FR-008, D6]
- [x] CHK008 Are the performance tier, complexity and bench named? [Measurability, Spec §Performance, SC-003]
- [x] CHK009 Are the docs and ADR to change named? [Completeness, Spec §FR-010]
- [x] CHK010 One sentence per line and no em dashes in every file of this folder. [Style, constitution]
