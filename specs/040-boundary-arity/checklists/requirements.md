# Requirements Checklist: boundary arity

**Purpose**: Test whether the requirements for #66 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec cover every case the issue names: zero, missing, extra and nested-expression arguments? [Completeness, Spec §User Story 1, §SC-002]
- [ ] CHK002 Are a keyless declaration with a matching use and every tracked model required to stay free of new findings? [Completeness, Spec §User Story 2, §FR-004, §SC-003]
- [ ] CHK003 Are an undeclared boundary, a repeated declaration, an empty slot and a shared command (#62) each resolved by a requirement or edge case? [Completeness, Spec §Edge Cases, §FR-006]
- [ ] CHK004 Are the catalogue entry, the regenerated `docs/RULES.md` and the `docs/LANGUAGE.md` text and grammar each named as required changes? [Completeness, Spec §FR-007, §FR-008]
- [ ] CHK005 Is the effect on the board, exports and listings stated, so the plan does not change them by accident? [Completeness, Spec §FR-009, §Assumptions]

## Clarity

- [ ] CHK006 Is the argument count defined precisely enough to compute, including nesting, strings, whitespace and empty parts? [Clarity, Spec §FR-002, §Edge Cases]
- [ ] CHK007 Is the finding's message defined exactly, including how several declared counts are listed? [Clarity, Spec §FR-005]
- [ ] CHK008 Are the rule's id, severity, profile and category all stated? [Clarity, Spec §FR-001, §Clarifications]
- [ ] CHK009 Is it clear that argument text is never compared with key names? [Clarity, Spec §FR-003, §User Story 1 scenario 5]

## Consistency

- [ ] CHK010 Do the acceptance scenarios, the requirements and the clarifications agree on `warn` and on exit 0? [Consistency, Spec §FR-001, §User Story 2 scenario 4, §Clarifications]
- [ ] CHK011 Does the empty-slot rule agree with how the parser already splits a declaration's keys? [Consistency, Spec §FR-002, §Reproduction on main]
- [ ] CHK012 Does the repeated-declaration rule agree between the edge cases, FR-001 and FR-005? [Consistency, Spec §Edge Cases, §FR-001, §FR-005]

## Measurability and scope

- [ ] CHK013 Can each success criterion be checked by a test or a command without judgement? [Measurability, Spec §Success Criteria]
- [ ] CHK014 Are the performance and bundle budgets stated for the changed P0 function? [Measurability, Spec §FR-010]
- [ ] CHK015 Is out-of-scope work named: diagram changes, policy command arity and context scoping (#51)? [Scope, Spec §Assumptions, §Edge Cases]
