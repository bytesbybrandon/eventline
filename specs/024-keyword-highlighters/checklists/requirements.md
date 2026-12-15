# Requirements Checklist: keyword highlighters

**Purpose**: Test whether the requirements for #95 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the exact shape and order of the generated playground `HEAD` pattern specified? [Completeness, Spec §FR-001]
- [x] CHK002 Is it specified which part of `site/playground.js` the site build may rewrite, and that the rest is left unchanged? [Completeness, Spec §FR-002]
- [x] CHK003 Is it specified which grammar rules are built from the list and which stay hand-written? [Completeness, Spec §FR-003]
- [x] CHK004 Is the location and the consumers of the grammar module named? [Completeness, Spec §FR-003]
- [x] CHK005 Is the documentation change for contributors required, with the build step it names? [Completeness, Spec §FR-008]

## Clarity

- [x] CHK006 Is it clear how `event` is split from the other declarations so event names keep their color? [Clarity, Spec §FR-003, §US2]
- [x] CHK007 Is "committed" versus "built in memory" stated for each generated pattern? [Clarity, Spec §FR-002, §FR-004]
- [x] CHK008 Is the staleness check for the committed `HEAD` line defined well enough to fail on drift? [Clarity, Spec §FR-004]

## Consistency

- [x] CHK009 Do FR-005's test sources agree with FR-002 and FR-004 on which pattern each check reads? [Consistency]
- [x] CHK010 Do the Edge Cases and FR-002 agree on what the playground shows before the library loads? [Consistency]
- [x] CHK011 Does FR-009's release level agree with "no change to the language, CLI or output" and SC-002? [Consistency]

## Acceptance Criteria Quality

- [x] CHK012 Is SC-002 ("highlighted output unchanged") measurable against named inputs and outputs? [Measurability, Spec §SC-002]
- [ ] CHK013 Is SC-001 measurable without a real keyword being added to the language? [Measurability, Spec §SC-001, §US1] (Reviewer: SC-001 needs a real keyword added to the list, and no FR requires the playground and grammar builders to accept an injected list, which the US1 Independent Test relies on; see §SC-001, §FR-002, §FR-003.)

## Scenario and Edge Case Coverage

- [ ] CHK014 Are keywords whose `after` source holds characters special in JSON or in a regex literal covered? [Coverage, Spec §Edge Cases] (Reviewer: Edge Cases cover JSON string specials only; nothing says how the committed `HEAD` regex literal escapes an unescaped `/` or a line terminator in an `after` source; see §Edge Cases, §FR-002.)
- [ ] CHK015 Are the name forms (`readmodel from [...]`, `event from [...]`, `<word> -> go()`) covered for both highlighters? [Coverage, Spec §Edge Cases, §US1] (Reviewer: Edge Cases say `readmodel from [Cart]` and `event from [...]` stay uncolored, but the clause rule in both highlighters colors `from` there; it should say the leading word is not a keyword, and it names neither highlighter; see §Edge Cases.)

## Non-Functional

- [x] CHK016 Are the bundle budget, library purity and the required CI "build" check stated as requirements? [Non-functional, Spec §FR-006, §FR-007]
