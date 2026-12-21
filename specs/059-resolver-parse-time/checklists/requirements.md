# Requirements Checklist: resolver parse time

**Purpose**: Test whether the requirements for #208 are complete, clear and consistent before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the baseline the 5% is measured against named exactly, with the reason it stands for 1.25.0? [Completeness, Spec §Input, §Assumptions]
- [ ] CHK002 Is the parse-only microbench specified well enough to repeat: model, arms, alternation, statistic and spread? [Completeness, Spec §FR-006, §SC-001]
- [ ] CHK003 Are all readers of `matches` and `lost` that the new meaning affects named? [Completeness, Spec §FR-004]
- [ ] CHK004 Is what happens to the recorded parse exception (#207, `PERFORMANCE-STANDARDS.md`) specified both when SC-001 is met and when it is not? [Completeness, Spec §FR-008]
- [ ] CHK005 Are the budget blocks that must change named? [Completeness, Spec §FR-007]

## Clarity

- [ ] CHK006 Is "the index" defined so that FR-001 and FR-005 can be checked against code (its shape, where it lives, who reads it)? [Clarity, Spec §Key Entities]
- [ ] CHK007 Is "run-to-run noise" in US1 scenario 3 bounded, or replaced by the paired microbench for the decision? [Clarity, Spec §US1]
- [ ] CHK008 Is it clear that `lost` becomes absent rather than `null` on a reference that names no missing context, and that this is the only shape change visible through the read-only view? [Clarity, Spec §FR-004]

## Consistency

- [ ] CHK009 Do FR-004's statements about `matches` agree with the data model of spec 056 and with FR-004a of spec 056? [Consistency]
- [ ] CHK010 Does FR-005 keep exactly the error selection of main (earliest line, then order) for several repeats and clashes? [Consistency, Spec §US2]
- [ ] CHK011 Do SC-002's allocation figure and the Input's measured figures agree? [Consistency]

## Acceptance Criteria Quality

- [ ] CHK012 Is SC-001 decidable from one stated measurement, with its spread reported? [Measurability]
- [ ] CHK013 Is SC-003's "byte-identical" checkable with existing tests, or does it need a named comparison? [Measurability]

## Scenario and Edge Case Coverage

- [ ] CHK014 Do the edge cases cover a command known only through a policy rule in several scopes, and a name defined twice in one scope and once in another? [Coverage, Spec §Edge Cases]
- [ ] CHK015 Is the folder form of the repeat error (file and line of the first definition) covered? [Coverage, Spec §US2]
- [ ] CHK016 Is the 10x (P0 size, 26 kB) case measured as well as 50x? [Coverage, Spec §FR-006]
