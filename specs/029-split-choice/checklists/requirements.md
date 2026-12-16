# Requirements Checklist: the split choice

**Purpose**: Test whether the requirements for #126 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Are all places `@split` may attach, and all places it stays a free annotation, stated? [Completeness, Spec §FR-001, §Edge Cases]
- [ ] CHK002 Is every malformed form of `@split` listed with the parse error it gives, including a command that has a boundary? [Completeness, Spec §FR-003, §FR-004] (Reviewer: §FR-003 and §US1 AS4 do not list a bare `@split` with no parentheses or the angle form `@split<accept>`, and neither §FR-003 nor §FR-004 gives the exact message text, as `UPDATE_FORM` does for `@update`.)
- [x] CHK003 Are all three conditions of `split-guard` stated for both a boundary scope and a boundary-less command? [Completeness, Spec §FR-005]
- [x] CHK004 Is every output that shows the statement named: `parse -f json`, the `boundaries` and `commands` listings and the deployment caption? [Completeness, Spec §FR-002, §FR-007]
- [ ] CHK005 Are all docs to change named, including the third `@replication` page? [Completeness, Spec §FR-009, §FR-010] (Reviewer: §FR-009 and §FR-010 omit `EVENTLINE-AXI.md`, which documents the conditional `returns` column and must also document the new conditional `split` columns of `boundaries` and `commands`.)
- [x] CHK006 Do the test requirements cover each acceptance scenario of US1 to US3? [Completeness, Spec §FR-012]

## Clarity

- [x] CHK007 Is "a fact the command reads" defined precisely enough to decide each guard, including aliases and `from [...]` read models? [Clarity, Spec §FR-005]
- [x] CHK008 Is the region count of a scope defined unambiguously, including a missing system block and `@cost(regions=n)` above the declared count? [Clarity, Spec §FR-005, §Key Entities]
- [x] CHK009 Are the exact caption strings and listing column positions given? [Clarity, Spec §FR-007]
- [ ] CHK010 Is "byte for byte unchanged" tied to a check that can fail, with the built files allowed to change named? [Clarity, Spec §FR-008, §SC-001] (Reviewer: §FR-008 relies on existing tests, but no test loads `lib/commands/boundaries.js`, so nothing fails if that listing changes, and the built files allowed to change are described rather than named.)

## Consistency

- [ ] CHK011 Do the fix text, the edge cases and US2 agree on which statements silence the rule? [Consistency, Spec §FR-005, §FR-006, §US2] (Reviewer: the §FR-006 fix text says to state `@split(refuse)` on the boundary, which does not fit a boundary-less command whose scope is the command itself per §FR-005 and §US2 AS6.)
- [ ] CHK012 Is moving `split` out of `annotations` consistent with the listing's `annotations` column and with models that wrote `@split` before? [Consistency, Spec §FR-002, §Edge Cases] (Reviewer: the last edge case says any earlier `@split(...)` simply moves into `split`, but under §FR-003 and §FR-004 an earlier invalid value or one on a bounded command now fails to parse.)
- [x] CHK013 Do the requirements avoid any derived PACELC label, in line with constitution principle II? [Consistency, Spec §FR-007, §FR-009]

## Acceptance Criteria Quality

- [ ] CHK014 Is each success criterion measurable with a named command or test and a number? [Measurability, Spec §SC-001 to §SC-005] (Reviewer: §SC-005 names no command or test that measures it, and §SC-003 cites 49,090 bytes while the bundle in this copy is 49,248 bytes gzip.)
- [x] CHK015 Is the bundle and performance evidence the PR must carry specified, before and after? [Measurability, Spec §FR-013, §SC-003, §SC-004]
- [ ] CHK016 Is the source-verification rule for PACELC claims checkable by a reviewer? [Measurability, Spec §FR-011, §SC-005] (Reviewer: §FR-011 bars only quoting a paper, so a paraphrased claim attributed to a paper escapes it, and the citation form a reviewer should look for is not stated.)
