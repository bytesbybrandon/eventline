# Requirements Checklist: One replica convention for every scaled tier

**Purpose**: Test the quality of the requirements in spec.md before implementation.
**Created**: 2026-12-24
**Feature**: [spec.md](../spec.md)

- [x] CHK001 Does the spec state what exists today, verified against the code, apart from what changes? [Accuracy, Spec §What exists today]
- [x] CHK002 Does one convention cover the entry tier, services, workers and stores, with the unsized tiers named? [Completeness, Spec §D1, D7]
- [x] CHK003 Is every decision reversible and listed for the owner? [Completeness, Spec §Decisions]
- [x] CHK004 Is the divergence from Dyad named as deliberate, with items? [Consistency, Spec §D10, Appendix]
- [x] CHK005 Are the app's surfaces (canvas, minimap, Trace panel, metrics, landing) covered? [Completeness, Spec §D8, D9, User Story 3]
- [x] CHK006 Are the recording, ported test and e2e changes bounded? [Measurability, Spec §FR-007, FR-008]
- [x] CHK007 Is the no-migration rule stated? [Completeness, Spec §FR-012]
- [x] CHK008 Are the performance tier, complexity and bench named? [Measurability, Spec §Performance, SC-003]
- [x] CHK009 Are the docs and ADR to change named? [Completeness, Spec §FR-010]
- [x] CHK010 One sentence per line and no em dashes in every file of this folder. [Style, constitution]
