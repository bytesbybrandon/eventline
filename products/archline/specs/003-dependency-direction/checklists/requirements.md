# Requirements Checklist: Fix the engine dependency direction

**Purpose**: Test the quality of the requirements in spec.md before planning.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

- [x] CHK001 Does FR-001 cover every violation listed in docs/guardrails/ARCHITECTURE.md (Known violations)? [Completeness, Spec §FR-001, §FR-002, Target layout]
- [x] CHK002 Is "no two modules import each other" (constitution III) captured, including indirect cycles? [Completeness, Spec §FR-003]
- [x] CHK003 Is the kernel's position (domain may import it) stated consistently with constitution III? [Consistency, Spec §Edge Cases]
- [x] CHK004 Is "unchanged" for recordings and exports measurable? [Measurability, Spec §SC-002, §FR-004]
- [x] CHK005 Is it clear which files may move and which entry must stay stable? [Clarity, Spec §Assumptions]
- [x] CHK006 Is the failure output of the dependency check specified enough to act on? [Clarity, Spec §FR-004, US1 AS3]
