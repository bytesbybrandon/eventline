# Requirements Checklist: service team

**Purpose**: Test whether the requirements for #91 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are all three diagrams that show the team named, and are the views that do not show it named? [Completeness, Spec §FR-001, §FR-003]
- [ ] CHK002 Are the columns and their order specified for both `actors` and the `parse` services table? [Completeness, Spec §FR-004, §FR-005]
- [ ] CHK003 Is the exact completion insert and caret position specified? [Completeness, Spec §FR-006]
- [ ] CHK004 Are the required changes to `docs/ACTORS.md` and `EVENTLINE-AXI.md` specified? [Completeness, Spec §FR-008]

## Clarity

- [ ] CHK005 Is the wording of the diagram line defined for a service with a team, without a team, and with a schedule? [Clarity, Spec §FR-001, §FR-002]
- [ ] CHK006 Is the value of the `team` cell defined for an actor, a service with no team, and in JSON? [Clarity, Spec §FR-004]
- [ ] CHK007 Is it unambiguous that `team` never appears in the `attributes` cell, including for a bare `{ team }`? [Clarity, Spec §FR-004, §Edge Cases]

## Consistency

- [ ] CHK008 Do the user story scenarios agree with FR-001 to FR-006 on the diagram wording and the output columns? [Consistency]
- [ ] CHK009 Does the bare `{ team }` rule agree across the edge cases, FR-002, FR-004 and FR-007? [Consistency]
- [ ] CHK010 Do the recorded clarifications agree with the requirements they settle? [Consistency, Spec §Clarifications]

## Acceptance Criteria Quality

- [ ] CHK011 Are SC-001 to SC-004 measurable against a named model and named outputs? [Measurability]
- [ ] CHK012 Does SC-004 name every test file expected to change? [Measurability, Spec §SC-004]

## Scenario and Edge Case Coverage

- [ ] CHK013 Is a service that is both declared and a scheduled policy worker covered in containers and dataflow? [Coverage, Spec §US1, §FR-001]
- [ ] CHK014 Is a service without a team shown to behave as today everywhere except the new blank cell? [Coverage, Spec §FR-009]

## Dependencies and Assumptions

- [ ] CHK015 Is the effect on existing consumers of `actors -f json` and `parse` stated, with its version impact? [Assumption, Spec §FR-010]
- [ ] CHK016 Are the scope boundaries stated: service `kind` (#92) out, no parser change, no new rule? [Assumption, Spec §Key Entities, §FR-007, §Assumptions]
