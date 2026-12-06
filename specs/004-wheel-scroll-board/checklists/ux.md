# UX Requirements Quality Checklist: Wheel scroll on focused board

**Purpose**: Unit tests for requirements writing
**Created**: 2026-12-05
**Feature**: [spec.md](../spec.md)

## Completeness
- [x] CHK001 Are overflow/axis rules specified for single-axis and both-axis overflow? [Completeness, Spec §FR-001-FR-004]
- [x] CHK002 Are focus and modifier exclusions specified (Ctrl/Cmd zoom, unfocused page scroll)? [Completeness, Spec §FR-005-FR-006]
- [x] CHK003 Are deltaMode and clamping requirements specified? [Completeness, Spec §FR-007]

## Clarity
- [x] CHK004 Is axis-lock behavior clearly defined (burst + reset gap)? [Clarity, Spec §FR-009, Clarifications]
- [x] CHK005 Is boundary behavior clearly defined (clamp, no axis switch)? [Clarity, Spec §FR-010, Clarifications]
- [x] CHK006 Is Shift+wheel meaning explicit for both-axis overflow? [Clarity, Spec §FR-003]

## Consistency
- [x] CHK007 Do scenarios and FRs consistently preserve existing arrow/drag/touch behavior? [Consistency, Spec §FR-008, User Story 2]

## Scenario Coverage
- [x] CHK008 Are primary scenarios covered for horizontal-only, vertical-only, both-axis, trackpad deltaX? [Coverage, Spec §User Story 1]
- [x] CHK009 Are exception scenarios covered for unfocused wheel and Ctrl/Cmd+wheel? [Coverage, Spec §User Story 2]

## Acceptance Criteria Quality
- [x] CHK010 Are success criteria measurable and traceable? [Acceptance Criteria, Spec §SC-001-SC-004]
