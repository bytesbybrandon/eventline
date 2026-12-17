# Requirements Checklist: extension blocks

**Purpose**: Test whether the requirements for #158 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the keyword rule for `extension` fully specified, including what may sit between the word, the namespace and `{`, and that `{` is on the same line? [Completeness, Spec §FR-001, Edge Cases]
- [x] CHK002 Is every row of the issue's keyword table given an acceptance scenario with its expected meaning? [Completeness, Spec §User Story 2]
- [x] CHK003 Are the fields, order and values of `extensionBlocks` specified, including `text` for an empty block and which lines `line` and `endLine` name? [Completeness, Spec §FR-004, §User Story 1]
- [ ] CHK004 Is every parse error the feature adds given with its exact message, its line and the order the checks run in? [Completeness, Spec §FR-006, §FR-007] (Reviewer: FR-002a reads braces-only blocks only at the top level, so a block inside a context holding `note 1) a/*b` fails first with `Unclosed "/*"` from `lib/comments.js`, not with the FR-006 context message.)
- [x] CHK005 Is what `check(model, { extensions })` does with each block of a loaded namespace specified, including the start line handed to the parser and the order of several blocks? [Completeness, Spec §FR-010, §User Story 4]
- [x] CHK006 Is the shape of `run()`'s returned overlays and sources specified, including the carrier order and what happens to `fact-twice`? [Completeness, Spec §FR-012, Clarifications Q1]
- [x] CHK007 Is the behaviour for a loaded extension without a block parser specified with its message, rule, namespace, tier and line? [Completeness, Spec §FR-013, Clarifications Q2]

## Clarity

- [x] CHK008 Is "only `{` and `}` decide where a block ends" defined precisely enough to test stray `)` and `]`, braces in strings and comments, an odd `"`, and `http://x/}`? [Clarity, Spec §FR-002, Edge Cases]
- [x] CHK009 Is "the original text between the braces" defined precisely enough to test comments, spacing, blank lines and line breaks at both ends? [Clarity, Spec §FR-003, §FR-004]
- [x] CHK010 Is the `unchecked-namespace` message specified exactly for blocks only, annotations only and both, including plurals and the reported line? [Clarity, Spec §FR-009, §User Story 5]

## Consistency

- [x] CHK011 Do the parse-output requirements agree with "`parse -f json` unchanged" and the unchanged guarantee goldens? [Consistency, Spec §FR-005, §SC-002]
- [x] CHK012 Is the requirement that `balanced()` stays unchanged for every caller consistent with `namespacedAnnotation()` moving to the new reader and with blocks counting only braces? [Consistency, Spec §FR-003, §SC-003]
- [x] CHK013 Is the namespace-form message for blocks the same as the one #157 gives annotations, in the scenario and in the requirement? [Consistency, Spec §FR-006, §User Story 3, Clarifications Q3]
- [x] CHK014 Do the mapping of block findings and the `workshop` and `@accept` behaviour agree with #157's FR-013a for annotation findings? [Consistency, Spec §FR-011, §User Story 4]

## Scope and measurability

- [x] CHK015 Are the browser bundle limit, the stub boundary and the before and after measurements stated as checkable outcomes? [Measurability, Spec §FR-015, §FR-017, §SC-004]
- [x] CHK016 Is what stays out of scope (syntax inside a block, sidecars, `--extension`, extension rules, blocks inside contexts) stated so that no requirement depends on it? [Scope, Spec §Assumptions, Overlap]
