# Requirements Quality Checklist: Reject readmodel from [...] with a hint

**Purpose**: Check that the spec for #180 is complete, clear and testable before planning.
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the rejected pattern defined exactly, including whitespace, line breaks, comments and `from[` with no space? [Completeness, Spec §Edge Cases, §FR-001]
- [x] CHK002 Does the spec name every place a statement may start where the error must fire (top level, `context`, `policy Name =`)? [Completeness, Spec §FR-001, §US1]
- [ ] CHK003 Are all `readmodel` and `view` event and actor forms that keep their meaning listed? [Completeness, Spec §US2, §FR-003] (Reviewer: FR-003 covers only `readmodel`, and neither it nor US2 lists `view -> refresh(id)`, `view --[g]-->`, `view @note`, `view { id } from [X]`, `readmodel @note("x") from [X] -> ...`, or `view from [a] = [E] => { a }`, which main parses as a read model named `from`.)
- [x] CHK004 Is the change to the `automation-reads-event` suggestion specified for named and unnamed policies? [Completeness, Spec §FR-004a]
- [x] CHK005 Does the spec say what happens to the guarantee fixture line and its goldens? [Completeness, Spec §Edge Cases]
- [x] CHK006 Are the docs that must change named, with the repo's docs style rules? [Completeness, Spec §FR-005]

## Clarity

- [x] CHK007 Is the order of the three forms in the hint stated unambiguously? [Clarity, Spec §FR-002, §US1 scenario 4]
- [x] CHK008 Is it clear that the hint names the word written (`readmodel` or `view`)? [Clarity, Spec §FR-002, §US1 scenario 7]
- [x] CHK009 Is the line the error reports defined for one-line and multi-line input? [Clarity, Spec §US1 scenarios 1 to 3]
- [ ] CHK010 Is it clear that the highlighters and completion do not change, and why? [Clarity, Spec §Edge Cases, §FR-006] (Reviewer: Edge Cases covers only `readmodel`; `view from [` is colored as a declaration keyword by the playground HEAD and the `view` keyword entry, and the spec does not say whether that stays.)

## Consistency

- [ ] CHK011 Do the clarifications, the scenarios and the requirements agree on `view`, the hint order and the rule suggestion? [Consistency, Spec §Clarifications] (Reviewer: FR-003 keeps the meaning of `readmodel` forms only, while US2 scenario 5 and Edge Cases also keep `view` forms.)
- [ ] CHK012 Is the scope consistent with the owner's decision that a policy triggered by read model changes is not added? [Consistency, Spec §Input] (Reviewer: Input puts "a policy triggered by read model changes" out of scope, while FR-002 leads the hint with `from [...] -> ...` "whenever the read models change"; the spec never says this is the existing form from LANGUAGE.md, so the two read as contradictory.)

## Measurability

- [x] CHK013 Can SC-002 (every other input parses to the same model as on main) be checked objectively? [Measurability, Spec §SC-002]
- [x] CHK014 Are the bundle budget and the bench threshold stated with numbers? [Measurability, Spec §FR-008, §SC-003]

## Release

- [x] CHK015 Is the version level and the release-note content specified? [Completeness, Spec §FR-007]
