# Requirements Quality Checklist: block-comments

**Purpose**: Check that the spec for issues #137 and #141 is complete, clear and testable before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are the opener, the closer and the exact guard for where `/*` opens (line start, whitespace, `(`, `{`, `[`, `,`) all stated? [Completeness, Spec §FR-001, §FR-002] (Reviewer: The guard is stated, but FR-002 also says a block may go wherever whitespace may, and the guard forbids `/*` right after `)`, `]`, `}` or a name, where a top-level `//` works today (`on [ a ]// c` parses), so which rule wins is not exact.)
- [ ] CHK002 Is every place a block comment may appear covered: between statements, inside `( )`, `{ }` and `[ ]`, between tokens of one statement, and in typed scenario steps? [Completeness, Spec §FR-002, §US1, Edge Cases] (Reviewer: Typed scenario steps contradict: FR-002 says block comments are not recognized inside scenario bodies, while Edge Cases say a block in a typed step follows the bracket rule.)
- [ ] CHK003 Are the statement forms that look ahead with a pattern (`event` declarations, `policy Name =`, `every`, `cron`, `readmodel from`) named as needing to read through a block? [Completeness, Spec §FR-002, Edge Cases] (Reviewer: Edge Cases name five forms, but the parser also looks ahead by pattern in NAMED (context, system, actor, service, boundary, view), the scenario head, `on`/`from` before `[`, `in Boundary(`, `reject CODE`, the `(` after `-> name`, `from [` and context attribute lines, and none of these is named.)
- [x] CHK004 Is every reported line number named: parse errors, findings, `line` and `endLine`, `@link` and board source ranges, and folder file and line? [Completeness, Spec §FR-005, §US2]
- [ ] CHK005 Is every editor and docs surface that changes named by file: playground and app highlighting, completion, auto-pairing, event-name selection, the docs grammar, docs/LANGUAGE.md and the parser header? [Completeness, Spec §FR-007, §FR-008, §US4] (Reviewer: lib/keywords.js `after` patterns, which the parser, the playground HEAD (via scripts/build-site.js), the docs grammar and docs-site/src/code/eventline-source.mjs must agree with per test/keywords.test.js, are not named although FR-002 changes the shapes they describe.)
- [x] CHK006 Are both #141 deliverables stated with the exact minimum and its source? [Completeness, Spec §FR-011, §US5]

## Clarity

- [x] CHK007 Is the content of a block (`//`, `"`, `/*`) stated as plain comment text without room for a string or nesting reading? [Clarity, Spec §FR-002, §FR-003]
- [x] CHK008 Is the unclosed-block error worded exactly, and is the line it names unambiguous? [Clarity, Spec §FR-004, §US3]
- [x] CHK009 Is the stray `*/` behaviour stated as today's error, with no new wording? [Clarity, Spec §FR-004, Edge Cases]
- [x] CHK010 Is it unambiguous that a trailing block comment is outside a statement's range, while a block inside the statement keeps its own lines counted? [Clarity, Spec §FR-005, §US2 scenario 4]

## Consistency

- [ ] CHK011 Do the block rule and the existing `//` rule agree on strings, unquoted values such as `src/*.dsl`, and scenario bodies? [Consistency, Spec §FR-002, Edge Cases, Clarifications] (Reviewer: `//` has no guard between tokens today but `/*` would (FR-002), the editors detect `//` anywhere on a line while FR-007 does not say they use the parser guard for `/*` (so `src/*.dsl` may paint as a comment), and scenario bodies contradict as in CHK002.)
- [x] CHK012 Does the folder-model behaviour (no block across files, error names the file) agree with how folder.js parses each file alone? [Consistency, Spec §US3 scenario 2, Edge Cases]

## Measurability

- [x] CHK013 Is "models without `/*` parse exactly as today" testable, with no golden regenerated? [Measurability, Spec §FR-006, §SC-002]
- [ ] CHK014 Are the bench and bundle budgets stated with numbers and a before baseline? [Measurability, Spec §FR-009, §FR-010, §SC-003, §SC-004] (Reviewer: Numbers exist, but bench.js times 50x parse in a single run, FR-009 does not say how many after runs or which value is compared, the baseline is one lane machine, the bench text has no `/*`, and the P0 loop budget and the P0 functions in site/app/complete.js and site/app/editing.js are not covered.)
- [ ] CHK015 Is the line-shift criterion over the examples and fixtures concrete enough to automate? [Measurability, Spec §SC-001] (Reviewer: "Every test fixture" is not a defined set (most fixtures are inline test strings or models that fail to parse), and "between each pair of statements" and "every line" leave open statements inside contexts, a scenario after its command, and nested lines of branches, rules, steps and declarations.)
