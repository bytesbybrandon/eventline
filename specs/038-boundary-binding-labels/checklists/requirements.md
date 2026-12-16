# Requirements Checklist: boundary binding labels

**Purpose**: Test whether the requirements for #67 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec state what every event model output (SVG, Mermaid, DOT and the playground board) shows for differing bindings? [Completeness, Spec §FR-007]
- [x] CHK002 Is the shared command case (#62), where the binding is lost before groups are built, covered by a requirement and not only by the group label fix? [Completeness, Spec §FR-008, User Story 2]
- [x] CHK003 Are the edge cases of an undeclared boundary, a `@planned` command and a `@partition` shard sub-label each resolved by a requirement? [Completeness, Spec §Edge Cases, §FR-004, §FR-005]
- [ ] CHK004 Is a shared command whose declarations name two different boundaries specified, including which group it sits in and what its sub-label shows? [Completeness, Spec §FR-005, §FR-008] (Reviewer: FR-005 shows both bindings on such a card, but FR-003 says every box stays as on main when its group has one distinct binding, and FR-002 compares `args` only, so `Order(id)` and `Payment(id)` count as one binding; the spec also does not say whether the later `Payment(...)` binding counts toward a `Payment` group the card is not a member of.)
- [x] CHK005 Are the docs that must change named? [Completeness, Spec §FR-009]

## Clarity

- [ ] CHK006 Is "distinct binding" defined precisely enough to compute, including whitespace and which declarations count? [Clarity, Spec §FR-002, §FR-003] (Reviewer: FR-002 and FR-003 define sameness by `args` within one boundary, but FR-005 needs sameness across boundaries (name plus args) for a card, and the Reproduction section says the parser only trims when `squash` also collapses inner whitespace runs.)
- [x] CHK007 Is the sub-label format defined exactly, including the separator, the order of bindings and whether they are clipped? [Clarity, Spec §FR-005]
- [ ] CHK008 Is it clear which cards show a binding and which keep today's sub-label? [Clarity, Spec §FR-005] (Reviewer: FR-005 does not cover repeat boxes of a command made by `placeRepeats`, where `repeatSub` copies the sub-label only for dashed boxes, so a planned command's repeat would read `repeat · planned · in Order(x)` while any other repeat drops the binding.)
- [x] CHK009 Is the group label for differing bindings defined without depending on a boundary definition existing? [Clarity, Spec §FR-004, §Edge Cases]

## Consistency

- [x] CHK010 Do the acceptance scenarios give the same labels and sub-labels as FR-004 and FR-005 for both reproduction models? [Consistency, User Stories 1 and 2]
- [x] CHK011 Is the shared command's group placement consistent with `specs/034-repeated-command-actors` FR-006? [Consistency, Spec §FR-008]
- [x] CHK012 Are the link requirements consistent with keeping one `bnd:<name>` group per boundary? [Consistency, Spec §FR-004, §FR-006]
- [x] CHK013 Are the scope statements on #64, #65 and #66 consistent with the requirements (no rule added, no note line used)? [Consistency, Spec §Assumptions, §FR-008]

## Measurability

- [x] CHK014 Can SC-001 be checked mechanically against each exporter's text output? [Measurability, Spec §SC-001]
- [x] CHK015 Is "unchanged from main" for matching bindings testable as byte-identical output over named model sets, with the goldens unchanged? [Measurability, Spec §SC-002, §FR-003]
- [ ] CHK016 Are the performance and bundle budgets stated with numbers and the command that checks them? [Measurability, Spec §FR-010, §SC-003] (Reviewer: FR-010 states the 60,000-byte gzip bundle budget but names no command that checks it, such as `npm test` running `test/site.test.js`.)
