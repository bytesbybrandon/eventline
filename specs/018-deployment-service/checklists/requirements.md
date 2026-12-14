# Requirements Checklist: deployment service

**Purpose**: Test whether the requirements for #96 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the service box fully specified: label, line, box kind and arrows? [Completeness, Spec §FR-001, §FR-002]
- [ ] CHK002 Is the line specified for an event-triggered service, a scheduled service, and a service that is the worker of several policies? [Completeness, Spec §US1, §Edge Cases]
- [ ] CHK003 Are the box id and its default link specified, including what happens to a policy's `@link` and the source-line mapping? [Completeness, Spec §FR-003]
- [ ] CHK004 Is the doc change named with its file and place? [Completeness, Spec §FR-007]

## Clarity

- [ ] CHK005 Is the matching rule between a worker name and a service name unambiguous, including case? [Clarity, Spec §FR-001, §US1 scenario 4]
- [ ] CHK006 Is it clear which name the box shows when the policy writes the worker in another case than the `service` line? [Clarity, Spec §FR-001]
- [ ] CHK007 Is it clear how a service with an invalid, bare or empty `kind` is drawn? [Clarity, Spec §Edge Cases]

## Consistency

- [ ] CHK008 Is the box consistent with the containers and dataflow service box in kind and line? [Consistency, Spec §Clarifications, §FR-001]
- [ ] CHK009 Is the change consistent with the "One rule" in `docs/ARCHITECTURE.md`, so the diagram draws only what the model states? [Consistency, Spec §FR-006, §Clarifications]
- [ ] CHK010 Is the reversal of specs 011 and 014, which kept the deployment view unchanged, stated and limited to policy workers? [Consistency, Spec §Assumptions, §SC-003]

## Scenario coverage

- [ ] CHK011 Is an unmatched policy worker required to stay exactly as today? [Coverage, Spec §FR-004, §US1 scenario 3]
- [ ] CHK012 Are a missing `region:` and a boundary limited by `@cost(regions=n)` covered? [Coverage, Spec §Edge Cases]
- [ ] CHK013 Is a declared service that runs no policy covered? [Coverage, Spec §FR-006]

## Measurability

- [ ] CHK014 Can each success criterion be checked by a test or a command, with the model and the expected boxes named? [Measurability, Spec §SC-001, §SC-002]
- [ ] CHK015 Are the existing assertions and goldens that change named, with the reason? [Measurability, Spec §SC-003]
- [ ] CHK016 Are the P0 functions that change named, with the bench requirement? [Measurability, Spec §SC-004]
