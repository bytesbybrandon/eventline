# Requirements Checklist: loose ends on the board

**Purpose**: Test whether the requirements for #212 are complete, clear and consistent before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is every way an event becomes live listed, and every way it does not (refusing branch, never-running always edge, `on [...]` check, declaration, scenario step, annotation)? [Completeness, Spec §FR-001, §Edge Cases]
- [ ] CHK002 Are all the conditions that keep a read model drawn with loose ends hidden stated together (read, `@trigger`, live source)? [Completeness, Spec §FR-001, §FR-002]
- [ ] CHK003 Is the treatment of declared workers no policy runs stated as unchanged? [Completeness, Spec §FR-003]
- [ ] CHK004 Are both pages that carry the toggle named, with the exact new label? [Completeness, Spec §FR-007]
- [ ] CHK005 Are every doc, comment and budget block that names unused elements listed for change? [Completeness, Spec §FR-008]
- [ ] CHK006 Are the changed tests listed with the reason each changes? [Completeness, Spec §FR-011]

## Clarity

- [ ] CHK007 Is "live event" defined precisely enough to implement without reading the issue, including the meaning of `Model.recordedEvents`? [Clarity, Spec §FR-001, §Key Entities]
- [ ] CHK008 Is it clear how a read model box with several read models behind one id is judged? [Clarity, Spec §FR-004]
- [ ] CHK009 Is it clear which names stay (option, element id, storage key) and what a remembered setting does after the change? [Clarity, Spec §FR-007, §Clarifications Q4]

## Consistency

- [ ] CHK010 Do the title, the user stories and the requirements use one meaning for "recorded" and "live", consistent with Q1 and Q2? [Consistency]
- [ ] CHK011 Do the example lists in the introduction and SC-001 agree with FR-001 and FR-002 under the Q2 answer? [Consistency, Spec §SC-001]
- [ ] CHK012 Is FR-005 (CLI and `showUnused: true` unchanged) consistent with the assumption that no golden changes? [Consistency, Spec §FR-005, §Assumptions]

## Acceptance Criteria Quality

- [ ] CHK013 Does each clarification (Q1, Q2) have an acceptance scenario that tells the two answers apart? [Measurability, Spec §US1, §US2]
- [ ] CHK014 Are the performance requirements measurable for a function the existing bench does not exercise? [Measurability, Spec §FR-009]
- [ ] CHK015 Are the bundle budgets stated as numbers with how to measure them? [Measurability, Spec §FR-010, §SC-003]
