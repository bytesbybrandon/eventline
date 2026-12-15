# Requirements Checklist: deployment diagram speed

**Purpose**: Test whether the requirements for #120 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the change to `layoutLayered` stated precisely enough to keep every layer order unchanged, including ties? [Completeness, Spec §FR-001, §Edge Cases]
- [ ] CHK002 Is the change to `scripts/bench.js` copies specified, including which names each copy renames? [Completeness, Spec §FR-004] (Reviewer: FR-004 does not say which names are renamed or how; the measured 1,405,026-byte SVG needs `UserTimeline` renamed everywhere, read model included, while renaming only boundary declarations and `in` references gives 1,470,803 bytes, §FR-004 vs §Measured cause item 4.)
- [ ] CHK003 Are all outputs covered by the byte-identical requirement named: every diagram kind, every format, examples, test models and guarantee goldens? [Completeness, Spec §FR-002] (Reviewer: formats (svg, mermaid, dot) and themes are not enumerated and "test model" is undefined, §FR-002.)
- [ ] CHK004 Is it stated which bench rows and audit rows must be re-measured and recorded? [Completeness, Spec §FR-007] (Reviewer: FR-007 names no audit row for the deployment measurement and does not mention the scaling table or the `@link` deployment note under the audit table, §FR-007.)
- [ ] CHK005 Is the required PR evidence (bench tables and deployment timings, before and after) fully specified? [Completeness, Spec §FR-005] (Reviewer: FR-005 does not say how the deployment render timings are taken (runs, command), does not require the SC-001 CLI timings, and leaves the before model undefined, §FR-005.)

## Clarity

- [ ] CHK006 Is the P1 measurement for the deployment diagram defined by a command, a model and a run count? [Clarity, Spec §FR-008, §SC-001] (Reviewer: the command and run count are given, but `scripts/bench.js` never writes the 50x model to a file, so the CLI input is not defined, §FR-008, §SC-001.)
- [ ] CHK007 Is "barycenter computed once per layer sort" unambiguous for a box id that appears more than once in a layer? [Clarity, Spec §FR-001] (Reviewer: FR-001 says "each box" while the trial says "per distinct box id", and the deployment layers repeat ids, §FR-001, §Measured cause.)
- [ ] CHK008 Is the "before" side of the comparison defined, given that the bench model changes in the same PR? [Clarity, Spec §FR-005, §SC-003] (Reviewer: "main" could mean main's code on the old bench or main's code on the new bench, §FR-005, §SC-003.)

## Consistency

- [x] CHK009 Do the measured cause, the clarification and FR-001 to FR-008 agree on where the fix lands (`svg.js`, not `system.js`)? [Consistency, Spec §Measured cause, §Clarifications]
- [ ] CHK010 Do US1 scenario 3 and SC-003 state the same scaling target? [Consistency, Spec §US1, §SC-003] (Reviewer: US1 scenario 3 bounds 50x against 50 times 1x, SC-003 bounds the 50x to 10x ratio at about 10, §US1, §SC-003.)
- [x] CHK011 Does the edge case for repeated boundary names agree with FR-002 (output unchanged, only faster)? [Consistency, Spec §Edge Cases, §FR-002]

## Acceptance Criteria Quality

- [ ] CHK012 Are SC-001 to SC-004 each measurable with a named command and a numeric threshold? [Measurability, Spec §SC-001 to §SC-004] (Reviewer: SC-002 names no diff command, SC-003 says "about 10" with no command, and SC-004 says "a few bytes", §SC-002 to §SC-004.)
- [ ] CHK013 Is "no growth of `site/eventline.js` beyond a few bytes" bounded by a number or a test? [Measurability, Spec §SC-004] (Reviewer: "a few bytes" has no number and no test, §SC-004.)

## Scope

- [x] CHK014 Is the board's `g.insert` cost explicitly excluded, with the reason? [Scope, Spec §Assumptions]
- [ ] CHK015 Are the Performance & Risk Budget block updates required for every function the change touches? [Coverage, Spec §FR-006] (Reviewer: `layoutLayered` has no budget block today, so "updated" blocks do not require adding one, and `renderGraph`'s complexity line that names the sweep is not called out, §FR-006.)
