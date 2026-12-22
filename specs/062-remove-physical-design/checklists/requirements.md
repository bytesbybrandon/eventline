# Requirements Checklist: remove the physical design annotations and the containers and data flow diagrams

**Purpose**: Test whether the requirements for #202 and #203 are complete, clear and consistent before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is it stated what a model that still writes a removed annotation or names a removed diagram gets, and that nothing is special-cased for it? [Completeness, Spec §FR-002, §US1, §Edge Cases]
- [x] CHK002 Is every place a removed annotation is read named: the annotation list, the board, the `boundaries` table and each diagram? [Completeness, Spec §FR-001, §FR-004 to §FR-007]
- [x] CHK003 Is every surface that offers the removed diagram kinds named: KINDS, the CLI, `diagrams`, links, the site bundle, the playground and app tabs, and the practice UI? [Completeness, Spec §FR-008]
- [ ] CHK004 Are the examples, the playground starter text and completion snippets, the fixtures and the docs that use the removed constructs all covered? [Completeness, Spec §FR-011, §FR-013, §FR-015] (Reviewer: the landing page in site/index.html is not named: its hand-written copy of twitter-pure.dsl writes @partition and @bergcache under "A whole API in 75 lines", and its FAQ says read models name their cache or partition key, which the SC-001 grep cannot find; FR-013 and FR-008 cover only the playground and app.)

## Clarity

- [ ] CHK005 Is it unambiguous which docs must stop mentioning the removed constructs and which history is exempt? [Clarity, Spec §FR-011, §Assumptions] (Reviewer: FR-011 exempts only specs/ and docs/superpowers/, leaving archive/web/index.html and .docs/specflow/ neither named as docs nor exempt.)
- [x] CHK006 Is "remove whatever only those diagrams used" bounded so a reviewer can tell what stays? [Clarity, Spec §FR-009]
- [x] CHK007 Is the fate of default links into the removed diagrams stated without leaving room for retargeting? [Clarity, Spec §FR-010, §Clarifications]
- [x] CHK008 Is the new `site/diagrams.js` budget defined by a rule a reviewer can recompute, and is the `site/eventline.js` budget stated? [Clarity, Spec §FR-016]

## Consistency

- [x] CHK009 Do the boundaries columns in FR-005 agree with User Story 2's acceptance scenario? [Consistency, Spec §FR-005, §US2]
- [ ] CHK010 Is the no-compatibility answer applied everywhere, with no remaining requirement or scenario that asks for a migration message or a test of the old forms? [Consistency, Spec §Clarifications, §FR-002, §US1, §US3] (Reviewer: US1 Independent Test and scenario 2, and US3 scenarios 1, 4 and 5, exercise the old forms while FR-002 and Edge Cases forbid tests of them; the spec should say these scenarios are checked by hand or by the existing generic tests only.)

## Acceptance Criteria Quality

- [ ] CHK011 Is "byte-identical" measurable, with the inputs, kinds and formats of the comparison named? [Measurability, Spec §FR-012, §US4, §SC-004] (Reviewer: FR-012, SC-004, FR-007 "nothing else in it changes" and US3 scenario 2 do not say links are off, and with links on the board, context and deployment drawings of every example lose their containers and dataflow targets under FR-010, so they cannot be byte-identical.)
- [ ] CHK012 Are the allowed reasons for a changed golden listed so every change can be checked against them? [Measurability, Spec §US4, §FR-014] (Reviewer: US4 scenario 2 omits two reasons FR-013 forces: a fixture rewritten because it names a removed diagram, such as forms.dsl's @link(to="containers") and @link(to="dataflow"), and the resulting change to the golden's check section.)

## Scenario and Edge Case Coverage

- [x] CHK013 Are namespaced annotations that use a removed word as namespace or name kept working? [Coverage, Spec §FR-003, §Edge Cases]
- [x] CHK014 Are stale references to removed diagrams covered: a shared playground link, a restored tab and `@link(to=...)`? [Coverage, Spec §US3, §Edge Cases]

## Dependencies and Assumptions

- [x] CHK015 Is the boundary with the #197 to #199 lane stated, including the deployment diagram's interim state and who resolves merge conflicts? [Dependencies, Spec §Assumptions, §FR-007]
- [x] CHK016 Are the release consequences stated: minor version, the breaking removals in the release note, no backward compatibility of any kind? [Assumptions, Spec §FR-017, §Assumptions]
