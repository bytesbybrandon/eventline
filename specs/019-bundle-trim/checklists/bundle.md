# Requirements Checklist: bundle trim

**Purpose**: Test whether the requirements for #116 are complete, clear and consistent before planning.
**Created**: 2026-12-15
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the set of comment forms to remove (line, block, JSDoc, trailing after code) fully specified? [Completeness, Spec §FR-001, §Edge Cases]
- [x] CHK002 Are the literal kinds the scanner must skip (strings, template literals with nested `${ ... }`, regular expressions) all named? [Completeness, Spec §FR-001]
- [x] CHK003 Is the fate of a line that held only a comment, and of a line with code then a comment, specified? [Completeness, Spec §FR-002, §Edge Cases]
- [x] CHK004 Is the exact header comment the bundle keeps specified? [Completeness, Spec §FR-005]
- [x] CHK005 Are the documentation changes in PERFORMANCE-STANDARDS.md specified, including the new measurement and the enforcing test? [Completeness, Spec §FR-007, §FR-008]

## Clarity

- [x] CHK006 Is the budget threshold stated as an exact number of bytes and an exact measurement method? [Clarity, Spec §FR-007]
- [ ] CHK007 Is "keeping the code byte-for-byte otherwise" defined precisely enough to test, including whitespace inside and outside template literals? [Clarity, Spec §FR-002] (Reviewer: FR-002 names no oracle that proves only comment spans and emptied lines were removed, and it does not say what a block comment between tokens or a multi-line block comment with code on its first or last line leaves behind, where the prototype inserts a space or newline.)
- [x] CHK008 Is it clear whether the existing `PERF_BLOCK` regular expression is removed or kept alongside the new stripping? [Clarity, Spec §FR-003]

## Consistency

- [x] CHK009 Does the replacement of the "ordinary comments stay" assertion agree with FR-001 and the Assumptions? [Consistency, Spec §FR-006, §Assumptions]
- [ ] CHK010 Do the clarifications, FR-002, FR-005 and FR-007 agree with each other and with User Story 1? [Consistency] (Reviewer: User Story 1 scenario 2 says the bundle draws every example as the library does, but SC-002 and the existing site test render only twitter-pure through the bundle and no FR requires the other examples.)
- [x] CHK011 Does FR-004 (no change to `lib/`, no new dependency) agree with SC-003 and User Story 2? [Consistency]

## Acceptance Criteria Quality

- [x] CHK012 Are SC-001 to SC-003 measurable with named commands and named outputs? [Measurability]
- [ ] CHK013 Can each edge case be verified by a named test, either on the real bundle or on the stripping function? [Measurability, Spec §FR-006, §Edge Cases] (Reviewer: FR-006 names no test per edge case, and the stripping function has no stated importable home, while scripts/build-site.js rebuilds site/ as a side effect when required.)

## Scenario and Edge Case Coverage

- [x] CHK014 Are the regular-expression-versus-division ambiguity and regex literals containing `//` or `/*` covered? [Coverage, Spec §Edge Cases]
- [x] CHK015 Are the bundle's consumers (landing page through `site/playground.js`, and `site/app/index.html`) named, and is the claim that the docs-site does not read the bundle stated? [Coverage, Spec §Assumptions]
