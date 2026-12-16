# Requirements Quality Checklist: inline-await

**Purpose**: Check that the spec for issue #125 is complete, clear and testable before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the trigger stated as both `@update(inline)` and `@awaits(...)` on one read model line, with `@update(async)`, no `@update` and no `@awaits` each explicitly excluded? [Completeness, Spec §FR-001, §FR-003, §US2]
- [ ] CHK002 Is the finding's content fully specified: line, read model name, every awaited command and the two-option fix? [Completeness, Spec §FR-002]
- [ ] CHK003 Are the rule's name, severity, profile and category all stated? [Completeness, Spec §FR-001, Clarifications]
- [ ] CHK004 Are the docs changes named: catalogue entry with bad and good example, regenerated `docs/RULES.md`, the language reference sentence and the consistency guide sentence? [Completeness, Spec §FR-006, §FR-007]
- [ ] CHK005 Is the set of models that must stay unchanged and finding-free named concretely, including `examples/swipe-right.dsl` and the `docs/CONSISTENCY.md` models? [Completeness, Spec §FR-008]
- [ ] CHK006 Is `@accept` behaviour on the read model specified, including that no `accept-unused` follows? [Completeness, Spec §FR-004, §US1 scenario 3]

## Clarity

- [ ] CHK007 Is "one finding per read model line" unambiguous when `@awaits` names several commands, and is the order of the named commands stated? [Clarity, Spec §FR-002, §US1 scenario 2]
- [ ] CHK008 Is the interaction with `unknown-await`, `unrelated-await` and `inline-foreign-event` stated without room for a suppression reading? [Clarity, Spec §FR-005, Edge Cases]
- [ ] CHK009 Is the ordering of the `inline-await` finding relative to the same read model's other findings stated precisely enough to test? [Clarity, Spec §FR-005]
- [ ] CHK010 Is it clear that several read model lines of one name are checked each on its own line? [Clarity, Spec Edge Cases]

## Consistency

- [ ] CHK011 Do the user stories, edge cases, functional requirements and clarifications agree on the rule's name, severity and the independent firing of the other await rules? [Consistency, Spec §US1, §FR-001, §FR-005, Clarifications]
- [ ] CHK012 Is the decision not to report `@position` on a command awaited only by inline read models consistent with the rule reading only what the model states? [Consistency, Spec Edge Cases, Assumptions]
- [ ] CHK013 Is the "outputs unchanged" promise in US2 scenario 4 consistent with the board and `triggers` listing still showing `awaits` on the read model? [Consistency, Spec §US2, Edge Cases]

## Measurability

- [ ] CHK014 Can each success criterion be checked by a named test or command, with an exact expected count of `inline-await` findings filtered by rule? [Measurability, Spec §SC-001 to §SC-004]
- [ ] CHK015 Is the bundle budget requirement measurable with a stated byte limit and a named test? [Measurability, Spec §FR-009]
