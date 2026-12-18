# Requirements Checklist: open rule catalogue with tiers and namespaces, and composable profiles

**Purpose**: Test whether the requirements for #160 are complete, clear and consistent before planning.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is each of eventline's four profiles given its full definition (`includes`, `severity`, `demote`), and is it stated where today's per-rule `slicerm` levels go? [Completeness, Spec §FR-002, §FR-007]
- [x] CHK002 Is every finding kind (eventline rule, extension rule, kernel, extension parse, `rule-failed`, `accept-unused`) given its `namespace`, `tier` and remaining fields? [Completeness, Spec §FR-004, §FR-006, §FR-006a, §FR-013a]
- [ ] CHK003 Is `source` specified for a `load()` model with and without a line, and for a `parse()` model? [Completeness, Spec §FR-005, Edge Cases] (Reviewer: FR-005 now gives `check()` a `source` only on carrier findings, but FR-006a still says an extension rule finding carries `source` "per FR-005" and parse findings get today's fields "plus `source`", and FR-013a puts `source: null` on `rule-failed` from `check()`.)
- [x] CHK004 Is every `@accept` outcome specified: bare name, `eventline.` name, loaded namespace with and without that rule, namespace not loaded, invariant, `kernel.`, malformed text and missing reason? [Completeness, Spec §FR-015, §FR-016, §User Story 3]
- [x] CHK005 Is every error message (unknown profile, both options passed, profile outside its namespaces, profile changing an invariant, `rule-failed`) given its exact text and where it surfaces (API throw, CLI `error:` and exit code, finding)? [Completeness, Spec §FR-009, §FR-010, §FR-013a, Edge Cases]
- [x] CHK006 Is every command whose `--profile` becomes repeatable listed, and is `rules`' `--profile` and `--extension` behaviour stated? [Completeness, Spec §FR-019, §FR-020]
- [x] CHK007 Is the browser bundle's share of the change stated: which kernel subpath enters it, which code stays stubbed, and which bundle tests change? [Completeness, Spec §FR-012, §FR-023, Clarifications Q1]

## Clarity

- [x] CHK008 Is "later entries win" defined for a list where a profile appears twice or is included by an earlier entry, and for `demote` against a later `severity` map? [Clarity, Spec §FR-008, Edge Cases, §User Story 1]
- [x] CHK009 Is the condition for drawing the implied to-do read model stated in terms of the resolved list, including through an extension profile's `includes`? [Clarity, Spec §FR-018, §User Story 5, Clarifications Q4]
- [x] CHK010 Is the `unchecked-namespace` wording for accepts given for accepts alone and mixed with annotations and blocks? [Clarity, Spec §FR-016, Clarifications Q5]
- [x] CHK011 Is the `validate` text rendering of rule names defined for every namespace, `kernel` included? [Clarity, Spec §FR-014, Clarifications Q2]

## Consistency

- [x] CHK012 Do the compatibility requirements (identical findings for `profile` and `profiles`, unchanged text output and diagrams, goldens changed only by the new fields) agree with the issue's Compatibility section and with the changed unknown-profile message? [Consistency, Spec §User Story 2, §FR-010, §SC-002, §SC-003]
- [x] CHK013 Is `tier: 'core'` for every catalogue rule consistent across `RULES`, the registry host, findings and the rules reference? [Consistency, Spec §FR-001, §FR-003, §FR-021, §FR-022]
- [x] CHK014 Are the order of resolving severities, the workshop demotion and `accepted()` consistent, so acceptance never changes a severity? [Consistency, Spec §FR-011]

## Measurability

- [x] CHK015 Can each success criterion be checked by a test or a recorded measurement (bundle bytes, bench tables, example sweep)? [Measurability, Spec §SC-001 to §SC-005, §FR-023, §FR-024]
- [x] CHK016 Are the issue's eleven acceptance criteria each traceable to a requirement or a user story scenario? [Coverage, Spec §User Stories 1 to 5, §FR-001 to §FR-024]
