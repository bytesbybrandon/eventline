# Requirements Checklist: remove the physical design annotations and the containers and data flow diagrams

**Purpose**: Test whether the requirements for #202 and #203 are complete, clear and consistent before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is it stated what a model that still writes a removed annotation or names a removed diagram gets, and that nothing is special-cased for it? [Completeness, Spec §FR-002, §US1, §Edge Cases]
- [ ] CHK002 Is every place a removed annotation is read named: the annotation list, the board, the `boundaries` table and each diagram? [Completeness, Spec §FR-001, §FR-004 to §FR-007]
- [ ] CHK003 Is every surface that offers the removed diagram kinds named: KINDS, the CLI, `diagrams`, links, the site bundle, the playground and app tabs, and the practice UI? [Completeness, Spec §FR-008]
- [ ] CHK004 Are the examples, the playground starter text and completion snippets, the fixtures and the docs that use the removed constructs all covered? [Completeness, Spec §FR-011, §FR-013, §FR-015]

## Clarity

- [ ] CHK005 Is it unambiguous which docs must stop mentioning the removed constructs and which history is exempt? [Clarity, Spec §FR-011, §Assumptions]
- [ ] CHK006 Is "remove whatever only those diagrams used" bounded so a reviewer can tell what stays? [Clarity, Spec §FR-009]
- [ ] CHK007 Is the fate of default links into the removed diagrams stated without leaving room for retargeting? [Clarity, Spec §FR-010, §Clarifications]
- [ ] CHK008 Is the new `site/diagrams.js` budget defined by a rule a reviewer can recompute, and is the `site/eventline.js` budget stated? [Clarity, Spec §FR-016]

## Consistency

- [ ] CHK009 Do the boundaries columns in FR-005 agree with User Story 2's acceptance scenario? [Consistency, Spec §FR-005, §US2]
- [ ] CHK010 Is the no-compatibility answer applied everywhere, with no remaining requirement or scenario that asks for a migration message or a test of the old forms? [Consistency, Spec §Clarifications, §FR-002, §US1, §US3]

## Acceptance Criteria Quality

- [ ] CHK011 Is "byte-identical" measurable, with the inputs, kinds and formats of the comparison named? [Measurability, Spec §FR-012, §US4, §SC-004]
- [ ] CHK012 Are the allowed reasons for a changed golden listed so every change can be checked against them? [Measurability, Spec §US4, §FR-014]

## Scenario and Edge Case Coverage

- [ ] CHK013 Are namespaced annotations that use a removed word as namespace or name kept working? [Coverage, Spec §FR-003, §Edge Cases]
- [ ] CHK014 Are stale references to removed diagrams covered: a shared playground link, a restored tab and `@link(to=...)`? [Coverage, Spec §US3, §Edge Cases]

## Dependencies and Assumptions

- [ ] CHK015 Is the boundary with the #197 to #199 lane stated, including the deployment diagram's interim state and who resolves merge conflicts? [Dependencies, Spec §Assumptions, §FR-007]
- [ ] CHK016 Are the release consequences stated: minor version, the breaking removals in the release note, no backward compatibility of any kind? [Assumptions, Spec §FR-017, §Assumptions]
