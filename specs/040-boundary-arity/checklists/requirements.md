# Requirements Checklist: boundary arity

**Purpose**: Test whether the requirements for #66 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec cover every case the issue names: zero, missing, extra and nested-expression arguments? [Completeness, Spec §User Story 1, §SC-002]
- [x] CHK002 Are a keyless declaration with a matching use and every tracked model required to stay free of new findings? [Completeness, Spec §User Story 2, §FR-004, §SC-003]
- [x] CHK003 Are an undeclared boundary, a repeated declaration, an empty slot and a shared command (#62) each resolved by a requirement or edge case? [Completeness, Spec §Edge Cases, §FR-006]
- [x] CHK004 Are the catalogue entry, the regenerated `docs/RULES.md` and the `docs/LANGUAGE.md` text and grammar each named as required changes? [Completeness, Spec §FR-007, §FR-008]
- [x] CHK005 Is the effect on the board, exports and listings stated, so the plan does not change them by accident? [Completeness, Spec §FR-009, §Assumptions]

## Clarity

- [x] CHK006 Is the argument count defined precisely enough to compute, including nesting, strings, whitespace and empty parts? [Clarity, Spec §FR-002, §Edge Cases]
- [ ] CHK007 Is the finding's message defined exactly, including how several declared counts are listed? [Clarity, Spec §FR-005] (Reviewer: FR-005 does not say how "key arguments" reads for a count of 1, which the example form yields as "with 1 key arguments", nor how three or more declared counts are joined, and User Story 1 scenario 1 words the message differently from FR-005.)
- [x] CHK008 Are the rule's id, severity, profile and category all stated? [Clarity, Spec §FR-001, §Clarifications]
- [x] CHK009 Is it clear that argument text is never compared with key names? [Clarity, Spec §FR-003, §User Story 1 scenario 5]

## Consistency

- [x] CHK010 Do the acceptance scenarios, the requirements and the clarifications agree on `warn` and on exit 0? [Consistency, Spec §FR-001, §User Story 2 scenario 4, §Clarifications]
- [x] CHK011 Does the empty-slot rule agree with how the parser already splits a declaration's keys? [Consistency, Spec §FR-002, §Reproduction on main]
- [x] CHK012 Does the repeated-declaration rule agree between the edge cases, FR-001 and FR-005? [Consistency, Spec §Edge Cases, §FR-001, §FR-005]

## Measurability and scope

- [ ] CHK013 Can each success criterion be checked by a test or a command without judgement? [Measurability, Spec §Success Criteria] (Reviewer: SC-004 "no regression in the check column" names no threshold for noisy bench numbers, and SC-001 "the issue's reproduction" can be read as the spec's own four-command reproduction, which yields two findings.)
- [ ] CHK014 Are the performance and bundle budgets stated for the changed P0 function? [Measurability, Spec §FR-010] (Reviewer: FR-010 says the changed function must keep its budget block, but `placementIssues` in `lib/rules/core.js` has none today, so the spec must require adding one and updating the complexity line of the `check` budget block.)
- [x] CHK015 Is out-of-scope work named: diagram changes, policy command arity and context scoping (#51)? [Scope, Spec §Assumptions, §Edge Cases]
