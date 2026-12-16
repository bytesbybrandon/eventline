# Requirements Quality Checklist: block-comments

**Purpose**: Check that the spec for issues #137 and #141 is complete, clear and testable before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are the opener, the closer and the exact guard for where `/*` opens (line start, whitespace, `(`, `{`, `[`, `,`) all stated? [Completeness, Spec §FR-001, §FR-002]
- [ ] CHK002 Is every place a block comment may appear covered: between statements, inside `( )`, `{ }` and `[ ]`, between tokens of one statement, and in typed scenario steps? [Completeness, Spec §FR-002, §US1, Edge Cases]
- [ ] CHK003 Are the statement forms that look ahead with a pattern (`event` declarations, `policy Name =`, `every`, `cron`, `readmodel from`) named as needing to read through a block? [Completeness, Spec §FR-002, Edge Cases]
- [ ] CHK004 Is every reported line number named: parse errors, findings, `line` and `endLine`, `@link` and board source ranges, and folder file and line? [Completeness, Spec §FR-005, §US2]
- [ ] CHK005 Is every editor and docs surface that changes named by file: playground and app highlighting, completion, auto-pairing, event-name selection, the docs grammar, docs/LANGUAGE.md and the parser header? [Completeness, Spec §FR-007, §FR-008, §US4]
- [ ] CHK006 Are both #141 deliverables stated with the exact minimum and its source? [Completeness, Spec §FR-011, §US5]

## Clarity

- [ ] CHK007 Is the content of a block (`//`, `"`, `/*`) stated as plain comment text without room for a string or nesting reading? [Clarity, Spec §FR-002, §FR-003]
- [ ] CHK008 Is the unclosed-block error worded exactly, and is the line it names unambiguous? [Clarity, Spec §FR-004, §US3]
- [ ] CHK009 Is the stray `*/` behaviour stated as today's error, with no new wording? [Clarity, Spec §FR-004, Edge Cases]
- [ ] CHK010 Is it unambiguous that a trailing block comment is outside a statement's range, while a block inside the statement keeps its own lines counted? [Clarity, Spec §FR-005, §US2 scenario 4]

## Consistency

- [ ] CHK011 Do the block rule and the existing `//` rule agree on strings, unquoted values such as `src/*.dsl`, and scenario bodies? [Consistency, Spec §FR-002, Edge Cases, Clarifications]
- [ ] CHK012 Does the folder-model behaviour (no block across files, error names the file) agree with how folder.js parses each file alone? [Consistency, Spec §US3 scenario 2, Edge Cases]

## Measurability

- [ ] CHK013 Is "models without `/*` parse exactly as today" testable, with no golden regenerated? [Measurability, Spec §FR-006, §SC-002]
- [ ] CHK014 Are the bench and bundle budgets stated with numbers and a before baseline? [Measurability, Spec §FR-009, §FR-010, §SC-003, §SC-004]
- [ ] CHK015 Is the line-shift criterion over the examples and fixtures concrete enough to automate? [Measurability, Spec §SC-001]
