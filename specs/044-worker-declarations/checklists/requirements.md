# Requirements Checklist: worker declarations

**Purpose**: Test whether the requirements for #155 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Are all four statement forms (bare, block, annotations, block and annotations) and every field of a worker entry, including when `annotations` and `context` are present, specified? [Completeness, Spec §FR-001, §FR-002, §US1]
- [x] CHK002 Is each of the three rules given a name, severity, profile, category, message, line and catalogue position, plus the parse error's exact wording? [Completeness, Spec §FR-003, §FR-006 to §FR-008, §FR-010]
- [ ] CHK003 Is every output that changes named (JSON, `actors` in TOON, text and JSON, board, keyword list, docs), and every output that does not (parse text, summary, other diagrams)? [Completeness, Spec §FR-004, §FR-005, §FR-011 to §FR-014, §Assumptions] (Reviewer: §FR-014 and §Assumptions leave out `eventline-axi deps` and the context diagram for a declared worker no policy runs, and §FR-013 does not name the LANGUAGE.md "Notes and annotations" and "Accepting a finding" paragraphs, which list only command, read model, policy or boundary and become wrong.)
- [x] CHK004 Are `@accept` handling and the finding subject for workers specified, including `accept-invalid` and `accept-unused`? [Completeness, Spec §FR-009, §US2]
- [x] CHK005 Are the board cases for a worker run by an unnamed policy, run only by named policies, and run by none all specified, including the hide-unused toggle? [Completeness, Spec §FR-012, §US3]

## Clarity

- [ ] CHK006 Is the keyword rule stated precisely enough to decide every row of the issue's keyword table and `worker from -> ...`? [Clarity, Spec §FR-001, §Reproduction, §Edge Cases] (Reviewer: §FR-001 does not say whether the whitespace after `worker` may be a newline; with the actor-style `\s+` the §Reproduction row `worker` alone then `foo -> x -> cmd()` becomes a declaration of `foo` failing with `Expected a statement` at line 2, which contradicts the §Edge Cases claim that `worker` alone keeps its 1.21.0 meaning.)
- [x] CHK007 Is name matching unambiguous for each comparison (duplicates exact, kind conflict case-insensitive, policy worker exact to workers and case-insensitive to services)? [Clarity, Spec §Edge Cases, §FR-006, §FR-008]
- [x] CHK008 Is the `-f json` shape of `actors` stated for both the declared and the undeclared case? [Clarity, Spec §FR-011, §Clarifications]
- [ ] CHK009 Is the unused worker box's id, lane, column order, sub-label and notes specified? [Clarity, Spec §FR-012, §US3] (Reviewer: §FR-012 says the box shows the `@note` text "as its notes" but processor and read model boxes keep notes in `fullNotes` (tooltip) with `notes: []`, so it is unclear which field, and the box's `ranges` for source highlighting are not specified.)

## Consistency

- [x] CHK010 Do the Clarifications answers appear without contradiction in the user stories, requirements and edge cases? [Consistency, Spec §Clarifications, §US3, §FR-011, §FR-012]
- [x] CHK011 Is "a declared service counts as a declared worker" applied the same way in `worker-undeclared` and in the edge cases? [Consistency, Spec §FR-008, §US2 scenario 6, §Edge Cases]
- [x] CHK012 Is the merge-order contract with #154 (id reader, worker entry shape, identity by exact name) consistent with the worker entry and duplicate rule in this spec? [Consistency, Spec §Overlap, §FR-002, §FR-003]

## Measurability

- [ ] CHK013 Can each success criterion be checked by a test or a command with a pass or fail result? [Measurability, Spec §SC-001 to §SC-004] (Reviewer: §SC-001 asks every #155 criterion to have a test that fails on main, which cannot hold for the keyword-table policy rows, unchanged example JSON or the gzip budget, and §SC-002 forbids guarantee golden changes that §FR-005 forces.)
- [ ] CHK014 Is "unchanged for models without a worker" checkable against named examples, goldens and output formats? [Measurability, Spec §FR-014, §SC-002] (Reviewer: §FR-014 says the guarantee goldens must not change, but §FR-005 adds `worker` to the "Unexpected" message, which appears twice in `test/fixtures/guarantee/parse-errors.json`, so the claim is contradictory as written.)

## Scope

- [x] CHK015 Are the out-of-scope items (attribute meaning, required declarations, unused workers on other diagrams, parse text and summary, `@id` on workers) stated explicitly? [Scope, Spec §Assumptions, §Edge Cases, §Overlap]
- [x] CHK016 Does every acceptance criterion of #155 map to a user story scenario or requirement? [Coverage, Spec §US1 to §US4, §FR-001 to §FR-015]
