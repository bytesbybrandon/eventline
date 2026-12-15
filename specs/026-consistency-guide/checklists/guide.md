# Requirements Checklist: consistency guide

**Purpose**: Test whether the requirements for #90 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are the page's file name, title, sections and their order all specified? [Completeness, Spec §FR-001, §FR-002]
- [ ] CHK002 Are the three example files named, with the content each must hold (tags, daily limit, `Matches`, pair boundary, username boundary)? [Completeness, Spec §FR-003, §FR-004]
- [ ] CHK003 Is every annotation and rule the page must cover listed? [Completeness, Spec §FR-008]
- [ ] CHK004 Are all docs-site touch points named (`PAGES` entry, description, sidebar group and position, generated boards)? [Completeness, Spec §FR-002, §FR-007]
- [ ] CHK005 Are the other docs that must change (`docs/EXAMPLES.md`, `docs/ARCHITECTURE.md`) named? [Completeness, Spec §FR-010]

## Clarity

- [ ] CHK006 Is "check cleanly" defined by profile and by severity, including how info hints and `@accept`ed findings count? [Clarity, Spec §FR-005]
- [ ] CHK007 Is the difference between the relaxed and strict daily limit stated precisely enough to write both models? [Clarity, Spec §FR-006]
- [ ] CHK008 Are the rows of the pair stream vs DCB comparison table specified? [Clarity, Spec §FR-007]
- [ ] CHK009 Is it clear which models the clean-check test covers (example files and every eventline block on the page)? [Clarity, Spec §FR-005, §SC-001]

## Consistency

- [ ] CHK010 Do the acceptance scenarios agree with the clarified decisions (boundary name `Pair(pairId)`, relaxed limit in the file, strict on the page)? [Consistency, Spec §User Story 2, §FR-006]
- [ ] CHK011 Do FR-004 and FR-012 agree that nothing under `site/` or `scripts/build-site.js` changes? [Consistency, Spec §FR-004, §FR-012, §SC-003]
- [ ] CHK012 Does the scope stay within docs and examples, with no new syntax or rule implied anywhere? [Consistency, Spec §Assumptions, §FR-009]

## Measurability and coverage

- [ ] CHK013 Can each success criterion be checked by a command or test without judgment? [Measurability, Spec §Success Criteria]
- [ ] CHK014 Are edge cases (refusal response, retry exhaustion, tests that read every file in `examples/`) covered by a requirement or scenario? [Coverage, Spec §Edge Cases]
- [ ] CHK015 Is the docs style rule (one sentence per line, no em dashes) a stated requirement? [Coverage, Spec §FR-011]
- [ ] CHK016 Is it stated how generated boards stay fresh (built from the example files, not committed)? [Coverage, Spec §FR-007]
