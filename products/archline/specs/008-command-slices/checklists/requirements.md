# Requirements Checklist: One slice per command

**Purpose**: Test the quality of the requirements in spec.md before planning.
**Created**: 2026-12-22
**Feature**: [spec.md](../spec.md)

- [ ] CHK001 Does every command `decide` handles today have exactly one slice and one scenario file, with names a reader can derive from the command name? [Completeness, Spec §Slices, §FR-001, §FR-002]
- [ ] CHK002 Is "behavior unchanged" stated in checkable terms (whole results, key order, rejection order, goldens not regenerated, a before and after matrix)? [Measurability, Spec §Unchanged, §FR-004, §FR-005, §SC-002]
- [ ] CHK003 Is the dispatcher's handling of inherited names, coerced keys and missing types specified, so the #241 bug class cannot return? [Clarity, Spec §The dispatcher, §US2 AC3]
- [ ] CHK004 Is the placement of slices and scenarios justified against the layer rules, with the reason `test/dependencies.test.js` needs no edit? [Consistency, Spec §Edge Cases, §FR-009]
- [ ] CHK005 Is the import cycle risk between `decider.js` and the slices closed by a stated rule? [Consistency, Spec §Slices]
- [ ] CHK006 Are the P0 budgets for `decide` and every slice measurable, with the tool and coverage source named? [Measurability, Spec §US2, §FR-010, §SC-001]
- [ ] CHK007 Is it clear what is out of scope (`evolve`, the files other work owns, the measure script), so the change touches only what it must? [Clarity, Spec §Assumptions, §FR-008]
- [ ] CHK008 Are test-first order, the moved tests and the test count stated so nothing is silently dropped? [Completeness, Spec §FR-006, §FR-007]
- [ ] CHK009 Are the bench, the ADR and the docs obligations stated? [Completeness, Spec §FR-011, §FR-012]
