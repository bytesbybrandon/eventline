# Requirements Checklist: confidence annotation checks

**Purpose**: Test whether the requirements for #68 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is each of the two rules given a name, severity, profile, category, title, why, fix and bad and good example? [Completeness, Spec §FR-001, §FR-003, §FR-006]
- [ ] CHK002 Is every statement that can carry `@confidence` listed as either a valid or an invalid placement, including the `always` edge and event declarations? [Completeness, Spec §FR-001, §FR-002, §Edge Cases] (Reviewer: A timer policy such as `every 5 minutes @confidence(level="low") -> reminder -> sendReminder()` parses and keeps the annotation on the policy, but §FR-001 and §FR-006a name only `policy on "event"`, so its placement and message are unspecified.)
- [x] CHK003 Is the line every finding points at specified for statements and for recordings, which have no line of their own? [Completeness, Spec §FR-001, §FR-003, §Edge Cases]
- [ ] CHK004 Is every way a recording's confidence can be wrong (missing level, unknown level, wrong case, unknown key, positional value, written twice) covered by a requirement or edge case? [Completeness, Spec §FR-003, §US2, §Edge Cases] (Reviewer: The angle form `@confidence<low>`, which the parser keeps as the plain string "low", and a repeated key such as `level="low", level="high"`, which the parser silently reduces to the last value, are not covered by §FR-003 or §Edge Cases.)
- [x] CHK005 Are the documentation changes (catalogue, generated rules page, language reference grammar and prose) all required? [Completeness, Spec §FR-006, §FR-007]

## Clarity

- [x] CHK006 Is "event emission" from normative rule 4 defined precisely as a recording in a command branch, policy rule or `always` edge? [Clarity, Spec §Assumptions, §FR-002]
- [x] CHK007 Are the exact message texts specified well enough to tell apart findings on recordings that share one source line? [Clarity, Spec §FR-006a, §Edge Cases]
- [x] CHK008 Is it clear how one confidence with several problems is reported (one finding, or one per problem)? [Clarity, Spec §FR-003, §FR-006a, §Edge Cases]
- [ ] CHK009 Is the widened `asOf` grammar stated precisely enough that every existing example can be checked against it? [Clarity, Spec §FR-007, §US3] (Reviewer: §FR-007 gives no grammar text for "any expression or quoted text", the grammar has no expression nonterminal to point at, and it does not say whether `time_expr`, used only by `confidence_fields`, is kept or removed.)

## Consistency

- [x] CHK010 Do the requirements avoid reporting one annotation under both rules (a misplaced confidence is not also checked for its level)? [Consistency, Spec §US2 scenario 5, §FR-003]
- [x] CHK011 Is the scope limit "no other annotation is checked" consistent with every user story and the unknown-key requirement, which applies only inside `@confidence`? [Consistency, Spec §FR-005, §US1 scenario 4, §FR-003]
- [ ] CHK012 Are the Clarifications answers reflected without contradiction in the requirements, edge cases and rule entries? [Consistency, Spec §Clarifications, §FR-001 to §FR-007] (Reviewer: The clarification to keep the examples as written collides with §FR-001 for docs/LANGUAGE.md line 374, where `event-name { payload } @confidence(...)` stands alone as a statement, which reads as a policy trigger the new rule reports.)
- [x] CHK013 Is the treatment of `level=low` without quotes consistent with how the parser reads every other annotation? [Consistency, Spec §Edge Cases]

## Measurability

- [x] CHK014 Can each success criterion be checked with an exact count of findings on a named model? [Measurability, Spec §SC-001 to §SC-003]
- [x] CHK015 Is "existing findings and goldens do not change" checkable against named examples and fixtures? [Measurability, Spec §FR-008, §SC-003]

## Scope

- [x] CHK016 Are the out-of-scope items (facts in `on`/`from`, normative rule 6, drawing confidence in diagrams, `reason` and `asOf` values) stated explicitly? [Scope, Spec §Edge Cases, §Assumptions]
