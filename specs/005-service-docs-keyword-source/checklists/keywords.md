# Keyword Source Requirements Checklist

**Purpose**: test whether the single-keyword-source requirements are complete, clear and consistent.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the full set of statement keywords enumerated, including synonyms? [Spec §Key Entities] (Open: Key Entities lists ten words with the view and readmodel synonyms, but the parser FORMS also start top-level statements with every, cron and from, which the Assumptions definition would include; the exclusion and its reason live only in research R2 and data-model; state it in spec Key Entities or Assumptions)
- [x] CHK002 Are all four editor surfaces named as consumers of the single definition? [Spec §FR-005] (Pass: FR-005 and Key Entities Editor surface name playground completion, playground highlighter, docs-site highlighter and docs-site code-block recognizer)
- [x] CHK003 Is it stated which surface's snippets are excluded from the keyword definition? [Spec §Edge Cases] (Pass: Edge Cases exclude the command and policy snippet bodies offered by completion from the keyword definition)
- [x] CHK004 Is the authority for "keywords the parser accepts" identified, so drift is measured against one reference? [Ambiguity, Spec §FR-006] (Pass: FR-006 and Assumptions make the parser the authority (words it accepts at the start of a top-level declaration); research R2 makes it concrete as FORMS, see CHK001 for the every, cron, from gap)

## Clarity

- [ ] CHK005 Is "guard" defined so each guarded keyword's required shape is unambiguous? [Clarity, Spec §FR-007] (Open: spec names only service, policy and event as guarded and gives example shapes in US2 AS3; research R4 adds guards for actor, scenario and every other keyword, and the current surfaces already differ (event allows // and excludes from in the playground but not in the docs recognizer; actor and scenario are unguarded in the highlighters); define the guard per keyword in spec Key Entities or data-model and say which surface behavior is canonical)
- [x] CHK006 Is "defined in one place" distinguished from "checked against one place" for the docs-site grammar? [Ambiguity, Spec §Assumptions] (Pass: Assumptions state the docs-site grammar may be generated from the definition or checked against it by a test)

## Consistency

- [ ] CHK007 Do FR-005 and the assumption allowing a test-checked grammar agree on what satisfies the requirement? [Conflict, Spec §FR-005] (Open: the Assumption lets a test-checked docs grammar satisfy FR-005, but it covers only the grammar while the plan also test-checks the playground highlighter, and it contradicts SC-003 one-place editing; amend spec FR-005, SC-003 and Assumptions to record the approved two-of-four deviation)
- [ ] CHK008 Is the excluded in-statement word list consistent with words the playground highlights separately? [Consistency, Spec §Edge Cases] (Open: Edge Cases list on, from, in, default, reject, but the docs-site grammar clause rule also highlights as; add as to the Edge Cases list)

## Acceptance Criteria Quality

- [ ] CHK009 Is SC-003's "exactly one place" measurable for a maintainer adding a keyword? [Measurability, Spec §SC-003] (Open: measurable in form (count places edited), but under the approved plan adding a keyword needs edits to lib/keywords.js, the playground HEAD pattern, the tmLanguage grammar and the parser, so SC-003 as written fails at acceptance; amend SC-003 to the approved deviation and say whether the parser edit counts)
- [x] CHK010 Does the failure message requirement name both the keyword and the surface? [Spec §FR-006] (Pass: FR-006 requires the failure to name the keyword and the surface; US2 AS2 repeats it)

## Scenario Coverage

- [ ] CHK011 Is removing a keyword from the language covered, not only adding one? [Gap] (Open: spec covers only adding a keyword; plan R2 set equality would catch a removal, but no spec requirement asks for it; add a removal scenario to US2 or FR-006)
- [ ] CHK012 Is a keyword whose guard changes covered by the drift requirement? [Gap] (Open: FR-006 covers unknown keywords only and FR-007 only keeping guards; the plan test compares words, not guards, so a parser guard change would not fail the suite; add a requirement or state it is out of scope in spec Assumptions)

## Non-Functional Requirements

- [ ] CHK013 Is behavior parity with PR #80 defined per surface so a regression is detectable? [Spec §FR-008] (Open: FR-008 says behavior matches PR #80 without per-surface definition, while the surfaces disagree today (docs recognizer accepts actor and scenario with any following name, event without //; playground highlighter differs) and tasks T010 builds the recognizer from shared after patterns that mirror the parser, which changes it; define parity per surface in spec FR-008 or list the intended behavior changes)
- [x] CHK014 Is the effect on the browser bundle size or edit-loop latency bounded? [Gap, Constitution §IV] (Pass: plan Technical Context and Constitution Check IV bound bundle size at 60 kB gzip with growth well under 1 kB and require no per-keystroke cost with bench before and after, carried into tasks T001 and T014)

## Dependencies and Assumptions

- [x] CHK015 Is the dependency on PR #80 being merged stated as a precondition? [Assumption] (Pass: Assumptions state the work starts from main after PR #80 merges or a branch that includes it)

## Revision 2026-12-13

- [ ] CHK016 Does every keyword have exactly one shape, a keyword example and a name example? [Spec §Keyword rules]
- [ ] CHK017 Are all intended behavior changes from today listed, so FR-008 parity is checkable? [Spec §Keyword rules, §FR-008]
- [ ] CHK018 Is the inclusion of `every`, `cron` and `from` stated with a reason? [Spec §Clarifications, §Keyword rules]
- [ ] CHK019 Is guard drift (a shape change in one place) required to fail the suite, not only word-set drift? [Spec §FR-006, §SC-004]
- [ ] CHK020 Does the spec state the two-of-four deviation in the requirement itself rather than only in the plan? [Spec §FR-005, §SC-003]
- [ ] CHK021 Is the parser change for brace-less `actor` and `service` specified with its effect on existing models? [Spec §FR-004, §Edge Cases]
