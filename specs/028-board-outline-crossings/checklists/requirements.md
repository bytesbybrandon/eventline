# Requirements Checklist: board within its P0 budget with many boundaries

**Purpose**: Test whether the requirements for #127 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec name every step the profile found superlinear (routing, label placement, board layout) and say which ones this change covers? [Completeness, Spec §Measured cause, §Clarifications]
- [ ] CHK002 Are all outputs covered by byte identity named: board formats and themes, every system diagram kind, every rule set with unused read models shown and hidden, the test-run recording and the bundle path? [Completeness, Spec §FR-003] (Reviewer: §FR-003 omits the board SVG with links on (`opts.links`, `opts.href`), which the playground draws, and does not say whether the rule set and unused options apply to the mermaid, dot and system kinds.)
- [ ] CHK003 Are all inputs for the byte-identity comparison listed, including the inline test models and every bench model? [Completeness, Spec §FR-003] (Reviewer: §FR-003 and the Bench model entity list four bench models, but `scripts/bench.js` builds six; the `50x+@link` and `50x+@board` models, each with one extra command, are missing.)
- [x] CHK004 Is it stated which parts of `PERFORMANCE-STANDARDS.md` must be re-measured, including a note on the remaining superlinear step? [Completeness, Spec §FR-006, §Clarifications]
- [x] CHK005 Is the PR evidence (bench tables for main and branch, run count, machine) fully specified? [Completeness, Spec §FR-007]

## Clarity

- [x] CHK006 Is "same route as today" defined strictly enough to keep ties between equally bad routes, not just the minimum excess? [Clarity, Spec §FR-001, §Edge Cases]
- [x] CHK007 Is the label-placement requirement clear that blockers must be seen in today's order, not only the same set? [Clarity, Spec §FR-002, §Edge Cases]
- [x] CHK008 Is each timing target defined by a command, a column, a model and a run count? [Clarity, Spec §SC-001 to §SC-003]
- [ ] CHK009 Is "a small share of the 250 ms budget" for routing in FR-001 measurable, or is SC-001 the only binding target? [Clarity, Spec §FR-001] (Reviewer: §FR-001 gives no number or column for a small share, and the bench has no routing column, so it is unmeasurable and the spec does not say SC-001 is the only binding target.)

## Consistency

- [x] CHK010 Do the measured cause, the clarifications and FR-001 to FR-002 agree on the three steps in scope? [Consistency, Spec §Measured cause, §Clarifications, §FR-001, §FR-002]
- [x] CHK011 Do US1 and US2 acceptance scenarios cite the same thresholds as SC-001, SC-002 and SC-004? [Consistency, Spec §US1, §US2, §Success Criteria]
- [x] CHK012 Does the edge case for rule-breaking arrows agree with the Assumptions and the clarification that they stay unchanged? [Consistency, Spec §Edge Cases, §Assumptions, §Clarifications]
- [x] CHK013 Does FR-008 (the result line in 027's SC-003) agree with SC-002? [Consistency, Spec §FR-008, §SC-002]

## Acceptance Criteria Quality

- [ ] CHK014 Are SC-001 to SC-005 each measurable with a named command and a numeric threshold? [Measurability, Spec §Success Criteria] (Reviewer: §SC-005 names no command for the 300-byte gzip growth, and `node scripts/bench.js` rounds the bundle to 0.1 kB, so the delta cannot be read to 300 bytes from it.)
- [ ] CHK015 Is the bundle growth limit bounded by a number and a test? [Measurability, Spec §SC-005] (Reviewer: §SC-005 bounds growth by 300 bytes, but `test/site.test.js` only enforces the absolute 60,000-byte limit, so no test bounds the growth.)
- [x] CHK016 Is it explicit that no test may be changed to make `test/board-crossings.test.js` pass? [Measurability, Spec §SC-004]
