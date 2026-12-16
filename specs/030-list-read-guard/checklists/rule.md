# Requirements Quality Checklist: list-read-guard

**Purpose**: Check that the spec for issue #129 is complete, clear and testable before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the trigger stated for both `list` and `page` cardinalities, and are `one` and a missing `@query` explicitly excluded? [Completeness, Spec §FR-001, §FR-003]
- [x] CHK002 Are both commands and policies covered, including where a policy finding is reported and how it names the policy? [Completeness, Spec §FR-006]
- [x] CHK003 Is the finding's content fully specified: subject, read model, cardinality, first offending guard and fix? [Completeness, Spec §FR-004]
- [x] CHK004 Are the docs changes named: catalogue entry with bad and good example, regenerated `docs/RULES.md`, and the language reference sentence near `@query`? [Completeness, Spec §FR-008]
- [x] CHK005 Is the set of models that must stay warning-free named concretely, including the consistency guide models? [Completeness, Spec §FR-009]

## Clarity

- [x] CHK006 Is "field read" defined precisely enough to implement without guessing: whole-word alias or read model name, then `.` and any word? [Clarity, Spec §FR-002, Key Entities]
- [x] CHK007 Is it unambiguous which name stands for a read with no alias? [Clarity, Spec §US1 scenario 3, §FR-002]
- [x] CHK008 Is "once per read" clear when several guards, or one guard over two reads, are involved? [Clarity, Spec Edge Cases]
- [x] CHK009 Is the interaction with `lagging-guard` and `freshness` stated without room for a suppression reading? [Clarity, Spec §FR-007]

## Consistency

- [x] CHK010 Do the user stories, edge cases and functional requirements agree on which whole-set forms stay quiet (`count(alias)`, a function taking the alias whole)? [Consistency, Spec §US3, §FR-002]
- [x] CHK011 Does the fix text in FR-004 match the clarified answer that points to `count(alias)`? [Consistency, Spec §FR-004, Clarifications]
- [ ] CHK012 Are the known limits (a bare word without a dot, fields used only in event fields) stated consistently with `lagging-guard`'s documented limit? [Consistency, Spec Edge Cases] (Reviewer: Edge Cases calls a guard naming the alias without a dot the same limit as `lagging-guard`, but `lagging-guard` does catch a bare alias and its documented limit (spec 008 FR-006) is a guard that does not name the read at all, so the two limits differ.)

## Measurability

- [ ] CHK013 Can each success criterion be checked by a named test or command, with an exact expected count of findings? [Measurability, Spec §SC-001 to §SC-004] (Reviewer: SC-002 names no test file, SC-003's docs code block claim has no named test (docs-examples.test.js checks only errors), and SC-004 gives no threshold.)
- [x] CHK014 Is "output unchanged for models without list or page reads" measurable through existing tests and goldens with none regenerated? [Measurability, Spec §US2 scenario 3, §SC-003]
- [ ] CHK015 Are the bundle budget and P0 bench requirements stated with their thresholds and the commands that measure them? [Measurability, Spec §FR-010, §SC-004] (Reviewer: FR-010 states the 60,000-byte gzip budget but not the test that measures it (`test/site.test.js`), and SC-004 names `node scripts/bench.js` but not the P0 threshold (50 ms at 30 kB).)
