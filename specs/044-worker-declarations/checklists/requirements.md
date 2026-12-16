# Requirements Checklist: worker declarations

**Purpose**: Test whether the requirements for #155 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Are all four statement forms (bare, block, annotations, block and annotations) and every field of a worker entry, including when `annotations` and `context` are present, specified? [Completeness, Spec §FR-001, §FR-002, §US1]
- [x] CHK002 Is each of the three rules given a name, severity, profile, category, message, line and catalogue position, plus the parse error's exact wording? [Completeness, Spec §FR-003, §FR-006 to §FR-008, §FR-010]
- [x] CHK003 Is every output that changes named (JSON, `actors` in TOON, text and JSON, board, keyword list, docs), and every output that does not (parse text, summary, other diagrams)? [Completeness, Spec §FR-004, §FR-005, §FR-011 to §FR-014, §Assumptions]
- [x] CHK004 Are `@accept` handling and the finding subject for workers specified, including `accept-invalid` and `accept-unused`? [Completeness, Spec §FR-009, §US2]
- [x] CHK005 Are the board cases for a worker run by an unnamed policy, run only by named policies, and run by none all specified, including the hide-unused toggle? [Completeness, Spec §FR-012, §US3]

## Clarity

- [x] CHK006 Is the keyword rule stated precisely enough to decide every row of the issue's keyword table and `worker from -> ...`? [Clarity, Spec §FR-001, §Reproduction, §Edge Cases]
- [x] CHK007 Is name matching unambiguous for each comparison (duplicates exact, kind conflict case-insensitive, policy worker exact to workers and case-insensitive to services)? [Clarity, Spec §Edge Cases, §FR-006, §FR-008]
- [x] CHK008 Is the `-f json` shape of `actors` stated for both the declared and the undeclared case? [Clarity, Spec §FR-011, §Clarifications]
- [ ] CHK009 Is the unused worker box's id, lane, column order, sub-label and notes specified? [Clarity, Spec §FR-012, §US3] (Reviewer: §FR-012 now puts `@note` in `fullNotes` with `notes: []`, but its last sentence and §US3 scenario 3 still say the box shows the text "as notes", which contradicts `notes: []`.)

## Consistency

- [x] CHK010 Do the Clarifications answers appear without contradiction in the user stories, requirements and edge cases? [Consistency, Spec §Clarifications, §US3, §FR-011, §FR-012]
- [x] CHK011 Is "a declared service counts as a declared worker" applied the same way in `worker-undeclared` and in the edge cases? [Consistency, Spec §FR-008, §US2 scenario 6, §Edge Cases]
- [x] CHK012 Is the merge-order contract with #154 (id reader, worker entry shape, identity by exact name) consistent with the worker entry and duplicate rule in this spec? [Consistency, Spec §Overlap, §FR-002, §FR-003]

## Measurability

- [x] CHK013 Can each success criterion be checked by a test or a command with a pass or fail result? [Measurability, Spec §SC-001 to §SC-004]
- [x] CHK014 Is "unchanged for models without a worker" checkable against named examples, goldens and output formats? [Measurability, Spec §FR-014, §SC-002]

## Scope

- [x] CHK015 Are the out-of-scope items (attribute meaning, required declarations, unused workers on other diagrams, parse text and summary, `@id` on workers) stated explicitly? [Scope, Spec §Assumptions, §Edge Cases, §Overlap]
- [x] CHK016 Does every acceptance criterion of #155 map to a user story scenario or requirement? [Coverage, Spec §US1 to §US4, §FR-001 to §FR-015]
