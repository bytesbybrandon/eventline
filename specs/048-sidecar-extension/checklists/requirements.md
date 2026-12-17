# Requirements Checklist: sidecar files, `--extension` and a source map

**Purpose**: Test whether the requirements for #159 are complete, clear and consistent before planning.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the sidecar file name specified for a single-file model, including a name with several dots, a name with no extension and a model that would be its own sidecar? [Completeness, Spec §FR-001, Edge Cases, Clarifications Q3]
- [x] CHK002 Is which files of a folder are sidecars specified, including dot files, subfolders, sort order and the `dsl` namespace? [Completeness, Spec §FR-002, §FR-003]
- [x] CHK003 Is the carrier order inside one namespace's overlay specified across inline annotations, blocks and several sidecars? [Completeness, Spec §FR-005, §User Story 1]
- [x] CHK004 Is each failing sidecar case (no sidecar parser, no list returned, a throw) given its message, rule, namespace, tier and location, and is it stated that other sidecars and blocks are still read? [Completeness, Spec §FR-006, §User Story 2]
- [x] CHK005 Is the content of `sources` specified for every carrier, with its origins and how `locate` answers for a `.dsl` line, a block line and a sidecar line? [Completeness, Spec §FR-007, §User Story 5]
- [x] CHK006 Is every command that takes `--extension` listed, and is it stated which command does not? [Completeness, Spec §FR-016, Edge Cases]
- [ ] CHK007 Is every command error given its exact text and exit code: module not found, a throw while loading, not an extension, and a registry error? [Completeness, Spec §FR-018, §FR-019, Clarifications Q4] (Reviewer: §FR-018 attaches exit code 1 only to the not-found case and the Edge Cases throw case gives none, and no requirement says whether these errors go to stderr, as `parse failed` does today, or stdout.)
- [x] CHK008 Is what `check()` does on a model from `parse()` rather than `load()` specified, and is the requirement to document that difference stated? [Completeness, Spec §FR-008a, Clarifications Q1]

## Clarity

- [x] CHK009 Are `line`, `endLine`, `subject` and `source` of a sidecar finding defined so that no `.dsl` statement can be attached to it? [Clarity, Spec §FR-009, Edge Cases]
- [x] CHK010 Is "the model read more than one file" defined clearly enough to test `validate`'s text output for a single file, a single file with a sidecar, a one-file folder and a folder of several files? [Clarity, Spec §FR-012]
- [x] CHK011 Is "resolved with Node's resolution from the current directory" defined clearly enough to test a package name and a relative path from a directory other than the model's? [Clarity, Spec §FR-017, Edge Cases]

## Consistency

- [x] CHK012 Do the requirements keep every existing finding field (`line`, `endLine`, `subject`, the folder `file` and rewritten `line`) at today's value while adding `source`, with no requirement contradicting the issue's compatibility section? [Consistency, Spec §FR-010, §FR-011, §FR-021]
- [x] CHK013 Are sidecar failures classified the same way #158 classifies block failures, and are carrier findings reported only by `validate` for all three carriers alike? [Consistency, Spec §FR-006, §FR-020, Clarifications Q2]
- [x] CHK014 Is the byte-identical bundle requirement consistent with where the sidecar and source handling is placed (only in the stubbed module and Node-only files)? [Consistency, Spec §FR-022, Clarifications Q1]

## Measurability and scope

- [x] CHK015 Can each success criterion be checked objectively, including identical CLI output without `--extension` and a byte-identical `site/eventline.js`? [Measurability, Spec §SC-001 to §SC-004]
- [x] CHK016 Are the issue's out-of-scope items and the work left to #160 and #161 stated, so the plan does not add a config file, subfolder sidecars, playground sidecars or extension rules? [Scope, Spec §Assumptions, §Overlap]
