# Requirements Checklist: the split choice

**Purpose**: Test whether the requirements for #126 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Are all places `@split` may attach, and all places it stays a free annotation, stated? [Completeness, Spec §FR-001, §Edge Cases]
- [ ] CHK002 Is every malformed form of `@split` listed with the parse error it gives, including a command that has a boundary? [Completeness, Spec §FR-003, §FR-004]
- [ ] CHK003 Are all three conditions of `split-guard` stated for both a boundary scope and a boundary-less command? [Completeness, Spec §FR-005]
- [ ] CHK004 Is every output that shows the statement named: `parse -f json`, the `boundaries` and `commands` listings and the deployment caption? [Completeness, Spec §FR-002, §FR-007]
- [ ] CHK005 Are all docs to change named, including the third `@replication` page? [Completeness, Spec §FR-009, §FR-010]
- [ ] CHK006 Do the test requirements cover each acceptance scenario of US1 to US3? [Completeness, Spec §FR-012]

## Clarity

- [ ] CHK007 Is "a fact the command reads" defined precisely enough to decide each guard, including aliases and `from [...]` read models? [Clarity, Spec §FR-005]
- [ ] CHK008 Is the region count of a scope defined unambiguously, including a missing system block and `@cost(regions=n)` above the declared count? [Clarity, Spec §FR-005, §Key Entities]
- [ ] CHK009 Are the exact caption strings and listing column positions given? [Clarity, Spec §FR-007]
- [ ] CHK010 Is "byte for byte unchanged" tied to a check that can fail, with the built files allowed to change named? [Clarity, Spec §FR-008, §SC-001]

## Consistency

- [ ] CHK011 Do the fix text, the edge cases and US2 agree on which statements silence the rule? [Consistency, Spec §FR-005, §FR-006, §US2]
- [ ] CHK012 Is moving `split` out of `annotations` consistent with the listing's `annotations` column and with models that wrote `@split` before? [Consistency, Spec §FR-002, §Edge Cases]
- [ ] CHK013 Do the requirements avoid any derived PACELC label, in line with constitution principle II? [Consistency, Spec §FR-007, §FR-009]

## Acceptance Criteria Quality

- [ ] CHK014 Is each success criterion measurable with a named command or test and a number? [Measurability, Spec §SC-001 to §SC-005]
- [ ] CHK015 Is the bundle and performance evidence the PR must carry specified, before and after? [Measurability, Spec §FR-013, §SC-003, §SC-004]
- [ ] CHK016 Is the source-verification rule for PACELC claims checkable by a reviewer? [Measurability, Spec §FR-011, §SC-005]
