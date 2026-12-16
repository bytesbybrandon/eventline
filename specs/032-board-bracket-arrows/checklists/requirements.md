# Requirements Quality Checklist: Stop the route search of board arrows that cannot keep the bracket rule

**Purpose**: Check that the spec's requirements are complete, clear, consistent and measurable before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec state, for every bench model with unused read models shown and hidden, how many arrows break the bracket rule today? [Completeness, Measured cause]
- [x] CHK002 Does the spec say which models change layout (none) and how that is proven? [Completeness, Scope, FR-001, FR-004]
- [x] CHK003 Does the spec say what the board and `check` report for an arrow that cannot keep the rule? [Completeness, FR-002]
- [x] CHK004 Are the docs, test, audit rows, bench tables and bundle bytes the change must update all named? [Completeness, FR-005 to FR-009, SC-005]

## Clarity

- [x] CHK005 Is the floor defined precisely enough (which brackets, which lane rows, which columns) to implement and prove without guessing? [Clarity, FR-003, Key Entities]
- [x] CHK006 Is it unambiguous that an arrow without a walling pair searches exactly as today, in today's order? [Clarity, FR-001, Edge Cases]
- [x] CHK007 Is "excess" defined the same way as `bracketExcess` computes it today? [Clarity, Key Entities]
- [x] CHK008 Is the scope statement clear that the issue's ideas (more channels, wider offsets, a detour) are ruled out, and why? [Clarity, Scope, Measured cause]

## Consistency

- [x] CHK009 Do the Clarifications, FR-001, FR-002, FR-004 and SC-003 agree that no board changes, with no leftover text from the rejected options? [Consistency]
- [x] CHK010 Do the measured counts (58 rule-breaking arrows; 36,047 tries falling to about 1,600) agree between Measured cause, User Story 1 and SC-002? [Consistency]

## Measurability

- [x] CHK011 Can SC-001 (250 ms on the three 50x rows) and SC-002 (at most 2,000 route tries) each be checked objectively, with the machine and method named? [Measurability, SC-001, SC-002]
- [x] CHK012 Is the byte-identity comparison's input, kind, format, theme and option set fully listed, including 2x, 3x and the bench models that take the early stop? [Measurability, FR-004]
- [x] CHK013 Is the 2x test's expected result (exactly one rule-breaking arrow, excess 2, floor 2) stated precisely? [Measurability, FR-005, User Story 2]

## Edge Cases and Scenario Coverage

- [x] CHK014 Are ties covered, so the arrow keeps the earliest route that reaches the floor, as today? [Coverage, Edge Cases]
- [x] CHK015 Are same-column, tree and one-column-apart arrows, and walls that cover more lane rows than the bracket holding both ends, covered? [Coverage, Edge Cases]
- [x] CHK016 Is the cost of computing the floor itself bounded, so it cannot add superlinear time to arrows that keep the rule? [Coverage, FR-006, SC-001]
