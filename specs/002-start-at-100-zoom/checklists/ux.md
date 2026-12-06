# UX Requirements Quality Checklist: Start diagrams at 100% zoom

**Purpose**: Unit tests for requirements writing (not implementation behavior)
**Created**: 2026-12-05
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Are initial-render zoom requirements specified for both large and small diagrams? [Completeness, Spec §FR-001, §FR-007]
- [x] CHK002 Are requirements explicit about which surfaces share this default (playground/app shared renderer)? [Completeness, Spec §FR-008]
- [x] CHK003 Are requirements defined for preserving existing zoom controls and shortcuts? [Completeness, Spec §FR-003, §FR-004, §FR-005]

## Clarity

- [x] CHK004 Is "new view" defined clearly enough to distinguish initial load from subsequent redraws? [Clarity, Spec §Clarifications]
- [x] CHK005 Is the expected zoom badge value on default render explicitly specified as `100%`? [Clarity, Spec §FR-002, §SC-001]
- [x] CHK006 Is "small diagram" behavior unambiguous about no upscaling above natural size? [Clarity, Spec §FR-007, Edge Cases]

## Consistency

- [x] CHK007 Do user stories, edge cases, and FRs consistently state that fit remains available but not default? [Consistency, Spec §User Story 2, §FR-001, §FR-003]
- [x] CHK008 Are redraw behavior requirements consistent between clarifications and edge cases (mode persists across redraws)? [Consistency, Spec §Clarifications, Edge Cases]

## Scenario Coverage

- [x] CHK009 Are primary, alternate, and recovery scenarios covered (default 100%, switch to fit, return to manual)? [Coverage, Spec §User Story 1-2]
- [x] CHK010 Are requirements specified for keyboard and pointer zoom interactions after default change? [Coverage, Spec §FR-004, §FR-005, Edge Cases]

## Acceptance Criteria Quality

- [x] CHK011 Are success criteria measurable and objectively verifiable without implementation details? [Acceptance Criteria, Spec §SC-001-SC-004]
- [x] CHK012 Are acceptance scenarios traceable to functional requirements with no missing mappings for default/fit behavior? [Traceability, Spec §User Scenarios, §FR-001-FR-006]
