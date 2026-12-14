# Keyword Source Requirements Checklist

**Purpose**: test whether the single-keyword-source requirements are complete, clear and consistent.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the full set of statement keywords enumerated, including synonyms? [Spec §Key Entities] (Pass: the Keyword rules table enumerates all 13 words, including the view and readmodel synonyms and every, cron and from)
- [x] CHK002 Are all four editor surfaces named as consumers of the single definition? [Spec §FR-005] (Pass: FR-005 and Key Entities Editor feature name all four editor features)
- [x] CHK003 Is it stated which surface's snippets are excluded from the keyword definition? [Spec §Edge Cases] (Pass: Edge Cases exclude the command and policy snippets offered by completion)
- [x] CHK004 Is the authority for "keywords the parser accepts" identified, so drift is measured against one reference? [Ambiguity, Spec §FR-006] (Pass: FR-006 and US2 AS2 make the parser the reference; data-model validation compares the list with the parser FORMS words)

## Clarity

- [x] CHK005 Is "guard" defined so each guarded keyword's required shape is unambiguous? [Clarity, Spec §FR-007] (Pass: the Keyword rules table gives the required following shape for every keyword, and research R4 turns each into an after lookahead)
- [x] CHK006 Is "defined in one place" distinguished from "checked against one place" for the docs-site grammar? [Ambiguity, Spec §Assumptions] (Pass: FR-005 separates the two built from the list (completion, docs recognizer) from the two checked against it by tests (playground highlighter, docs grammar))

## Consistency

- [x] CHK007 Do FR-005 and the assumption allowing a test-checked grammar agree on what satisfies the requirement? [Conflict, Spec §FR-005] (Pass: FR-005 now states the two-built, two-checked split directly, and SC-003 and Clarifications agree with it)
- [x] CHK008 Is the excluded in-statement word list consistent with words the playground highlights separately? [Consistency, Spec §Edge Cases] (Pass: Edge Cases list on, in, as, default, reject, matching the playground TOKEN and grammar clause rules; from becomes a statement keyword and keeps its in-statement highlighting per research R4)

## Acceptance Criteria Quality

- [ ] CHK009 Is SC-003's "exactly one place" measurable for a maintainer adding a keyword? [Measurability, Spec §SC-003] (Open: SC-003 counts one list edit plus named edits in the highlighter and grammar, but the parser FORMS are not built from the list, so a shape change also needs a parser edit that SC-003 does not allow for; add the parser to SC-003)
- [x] CHK010 Does the failure message requirement name both the keyword and the surface? [Spec §FR-006] (Pass: FR-006 requires the failure to name the keyword and the place)

## Scenario Coverage

- [x] CHK011 Is removing a keyword from the language covered, not only adding one? [Gap] (Pass: US2 AS3 covers a keyword removed from the list)
- [x] CHK012 Is a keyword whose guard changes covered by the drift requirement? [Gap] (Pass: FR-006 and SC-004 cover a shape disagreement in the parser or any editor feature, not only word drift)

## Non-Functional Requirements

- [x] CHK013 Is behavior parity with PR #80 defined per surface so a regression is detectable? [Spec §FR-008] (Pass: FR-008 plus Keyword rules define the target per surface: keyword heads follow the table on all four features and everything else matches PR #80)
- [x] CHK014 Is the effect on the browser bundle size or edit-loop latency bounded? [Gap, Constitution §IV] (Pass: plan Technical Context and Constitution Check IV bound bundle size at 60 kB gzip and keep the P0 budgets with a bench before and after (tasks T001, T018))

## Dependencies and Assumptions

- [x] CHK015 Is the dependency on PR #80 being merged stated as a precondition? [Assumption] (Pass: Assumptions state the work starts from main after PR #80)

## Revision 2026-12-13

- [ ] CHK016 Does every keyword have exactly one shape, a keyword example and a name example? [Spec §Keyword rules] (Open: view and readmodel share one row with only one name example, so view has none; the readmodel and event name examples readmodel from [A] -> w -> go() and event from [A] -> w -> go() are policies, while data-model asName requires a command issued by the word; give view its own name example and align the examples with data-model)
- [ ] CHK017 Are all intended behavior changes from today listed, so FR-008 parity is checkable? [Spec §Keyword rules, §FR-008] (Open: FR-008 exempts only changes listed under Keyword rules, but the service snippet change (FR-007) and new completion snippets for every, cron and from are not listed there, and lost highlighting for words such as system -> go() is covered only by a blanket sentence; list them in Keyword rules or widen FR-008)
- [x] CHK018 Is the inclusion of `every`, `cron` and `from` stated with a reason? [Spec §Clarifications, §Keyword rules] (Pass: Clarifications give the reason (each starts a top-level statement), marked as pending captain review)
- [x] CHK019 Is guard drift (a shape change in one place) required to fail the suite, not only word-set drift? [Spec §FR-006, §SC-004] (Pass: FR-006 and SC-004 require a shape disagreement in any single place to fail the suite)
- [x] CHK020 Does the spec state the two-of-four deviation in the requirement itself rather than only in the plan? [Spec §FR-005, §SC-003] (Pass: FR-005 states the two-of-four split and its reasons, and SC-003 is written for it)
- [x] CHK021 Is the parser change for brace-less `actor` and `service` specified with its effect on existing models? [Spec §FR-004, §Edge Cases] (Pass: FR-004 makes brace-less actor and service declarations with no attributes; Edge Cases keep actor -> go() and service -> go() as commands, and research R3 notes that only previously failing text changes)
