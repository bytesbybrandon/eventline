# Keyword Source Requirements Checklist

**Purpose**: test whether the single-keyword-source requirements are complete, clear and consistent.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the full set of statement keywords enumerated, including synonyms? [Spec §Key Entities]
- [ ] CHK002 Are all four editor surfaces named as consumers of the single definition? [Spec §FR-005]
- [ ] CHK003 Is it stated which surface's snippets are excluded from the keyword definition? [Spec §Edge Cases]
- [ ] CHK004 Is the authority for "keywords the parser accepts" identified, so drift is measured against one reference? [Ambiguity, Spec §FR-006]

## Clarity

- [ ] CHK005 Is "guard" defined so each guarded keyword's required shape is unambiguous? [Clarity, Spec §FR-007]
- [ ] CHK006 Is "defined in one place" distinguished from "checked against one place" for the docs-site grammar? [Ambiguity, Spec §Assumptions]

## Consistency

- [ ] CHK007 Do FR-005 and the assumption allowing a test-checked grammar agree on what satisfies the requirement? [Conflict, Spec §FR-005]
- [ ] CHK008 Is the excluded in-statement word list consistent with words the playground highlights separately? [Consistency, Spec §Edge Cases]

## Acceptance Criteria Quality

- [ ] CHK009 Is SC-003's "exactly one place" measurable for a maintainer adding a keyword? [Measurability, Spec §SC-003]
- [ ] CHK010 Does the failure message requirement name both the keyword and the surface? [Spec §FR-006]

## Scenario Coverage

- [ ] CHK011 Is removing a keyword from the language covered, not only adding one? [Gap]
- [ ] CHK012 Is a keyword whose guard changes covered by the drift requirement? [Gap]

## Non-Functional Requirements

- [ ] CHK013 Is behavior parity with PR #80 defined per surface so a regression is detectable? [Spec §FR-008]
- [ ] CHK014 Is the effect on the browser bundle size or edit-loop latency bounded? [Gap, Constitution §IV]

## Dependencies and Assumptions

- [ ] CHK015 Is the dependency on PR #80 being merged stated as a precondition? [Assumption]
