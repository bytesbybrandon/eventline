# Requirements Checklist: service team

**Purpose**: Test whether the requirements for #91 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are all three diagrams that show the team named, and are the views that do not show it named? [Completeness, Spec §FR-001, §FR-003] (Reviewer: FR-003 names the board and deployment views but not the sixth view, the context map, so not every view without the team is named.)
- [x] CHK002 Are the columns and their order specified for both `actors` and the `parse` services table? [Completeness, Spec §FR-004, §FR-005]
- [x] CHK003 Is the exact completion insert and caret position specified? [Completeness, Spec §FR-006]
- [ ] CHK004 Are the required changes to `docs/ACTORS.md` and `EVENTLINE-AXI.md` specified? [Completeness, Spec §FR-008] (Reviewer: FR-008 says "list `team` beside the actor attributes table" and "any changed columns" without saying what form the entry takes, and it does not name the stale `team: payments, critical: true` example in EVENTLINE-AXI.md or the "with its attributes" line in docs/ACTORS.md.)

## Clarity

- [x] CHK005 Is the wording of the diagram line defined for a service with a team, without a team, and with a schedule? [Clarity, Spec §FR-001, §FR-002]
- [x] CHK006 Is the value of the `team` cell defined for an actor, a service with no team, and in JSON? [Clarity, Spec §FR-004]
- [x] CHK007 Is it unambiguous that `team` never appears in the `attributes` cell, including for a bare `{ team }`? [Clarity, Spec §FR-004, §Edge Cases]

## Consistency

- [x] CHK008 Do the user story scenarios agree with FR-001 to FR-006 on the diagram wording and the output columns? [Consistency]
- [ ] CHK009 Does the bare `{ team }` rule agree across the edge cases, FR-002, FR-004 and FR-007? [Consistency] (Reviewer: the bare `{ team }` edge case says the diagrams show `service`, while FR-002 says a no-team service that is a scheduled worker shows its schedule line.)
- [x] CHK010 Do the recorded clarifications agree with the requirements they settle? [Consistency, Spec §Clarifications]

## Acceptance Criteria Quality

- [ ] CHK011 Are SC-001 to SC-004 measurable against a named model and named outputs? [Measurability] (Reviewer: SC-001 expects a line on Mailer in the dataflow diagram, but a service with no commands is not drawn there, and SC-004 names no diagram test or golden.)
- [ ] CHK012 Does SC-004 name every test file expected to change? [Measurability, Spec §SC-004] (Reviewer: SC-004 names two test files and then "the diagram tests that assert a service's line, and any golden" without naming them; none exist today, and the spec should say which new tests are added.)

## Scenario and Edge Case Coverage

- [ ] CHK013 Is a service that is both declared and a scheduled policy worker covered in containers and dataflow? [Coverage, Spec §US1, §FR-001] (Reviewer: US1 scenario 3 and FR-001 do not say what happens for a service that both issues a command and runs a scheduled policy, which today gets two boxes in containers and no schedule line in dataflow.)
- [x] CHK014 Is a service without a team shown to behave as today everywhere except the new blank cell? [Coverage, Spec §FR-009]

## Dependencies and Assumptions

- [ ] CHK015 Is the effect on existing consumers of `actors -f json` and `parse` stated, with its version impact? [Assumption, Spec §FR-010] (Reviewer: FR-010 says the change only adds fields, but FR-004 and FR-005 remove `team` from the existing `attributes` cell, so the version impact on consumers that read `attributes` is not stated.)
- [x] CHK016 Are the scope boundaries stated: service `kind` (#92) out, no parser change, no new rule? [Assumption, Spec §Key Entities, §FR-007, §Assumptions]
