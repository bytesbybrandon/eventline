# Requirements Checklist: open rule catalogue with tiers and namespaces, and composable profiles

**Purpose**: Test whether the requirements for #160 are complete, clear and consistent before planning.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is each of eventline's four profiles given its full definition (`includes`, `severity`, `demote`), and is it stated where today's per-rule `slicerm` levels go? [Completeness, Spec §FR-002, §FR-007]
- [ ] CHK002 Is every finding kind (eventline rule, extension rule, kernel, extension parse, `rule-failed`, `accept-unused`) given its `namespace`, `tier` and remaining fields? [Completeness, Spec §FR-004, §FR-006, §FR-006a, §FR-013a] (Reviewer: `rule-failed` (FR-013a) gives no value for `line`, `endLine`, `subject`, `category` or `source`, so its full shape is open.)
- [ ] CHK003 Is `source` specified for a `load()` model with and without a line, and for a `parse()` model? [Completeness, Spec §FR-005, Edge Cases] (Reviewer: FR-005 and the edge case give `source: null` to every finding with no line, which contradicts sidecar and fact-twice findings that carry a sidecar `source` with `line: null` today (`lib/rules/extensions.js` `shape`, `lib/commands/validate.js` `locate`).)
- [x] CHK004 Is every `@accept` outcome specified: bare name, `eventline.` name, loaded namespace with and without that rule, namespace not loaded, invariant, `kernel.`, malformed text and missing reason? [Completeness, Spec §FR-015, §FR-016, §User Story 3]
- [ ] CHK005 Is every error message (unknown profile, both options passed, profile outside its namespaces, profile changing an invariant, `rule-failed`) given its exact text and where it surfaces (API throw, CLI `error:` and exit code, finding)? [Completeness, Spec §FR-009, §FR-010, §FR-013a, Edge Cases] (Reviewer: the invariant and outside-namespace load errors are given only with `...` and "unchanged", and the spec does not say whether they surface as a `check` throw, a CLI `error:` with exit 1, or both (Edge Cases); the `accept-invalid` texts for an unknown rule of a loaded namespace and for `kernel.<x>` are not given either (FR-016).)
- [x] CHK006 Is every command whose `--profile` becomes repeatable listed, and is `rules`' `--profile` and `--extension` behaviour stated? [Completeness, Spec §FR-019, §FR-020]
- [ ] CHK007 Is the browser bundle's share of the change stated: which kernel subpath enters it, which code stays stubbed, and which bundle tests change? [Completeness, Spec §FR-012, §FR-023, Clarifications Q1] (Reviewer: FR-015 needs the kernel `acceptRule` on the pure path, but FR-012 exposes only `@productline/kernel/profiles`, so the subpath that brings `acceptRule` (and `lib/diagnostics.js`) into the bundle is unstated.)

## Clarity

- [x] CHK008 Is "later entries win" defined for a list where a profile appears twice or is included by an earlier entry, and for `demote` against a later `severity` map? [Clarity, Spec §FR-008, Edge Cases, §User Story 1]
- [x] CHK009 Is the condition for drawing the implied to-do read model stated in terms of the resolved list, including through an extension profile's `includes`? [Clarity, Spec §FR-018, §User Story 5, Clarifications Q4]
- [x] CHK010 Is the `unchecked-namespace` wording for accepts given for accepts alone and mixed with annotations and blocks? [Clarity, Spec §FR-016, Clarifications Q5]
- [x] CHK011 Is the `validate` text rendering of rule names defined for every namespace, `kernel` included? [Clarity, Spec §FR-014, Clarifications Q2]

## Consistency

- [ ] CHK012 Do the compatibility requirements (identical findings for `profile` and `profiles`, unchanged text output and diagrams, goldens changed only by the new fields) agree with the issue's Compatibility section and with the changed unknown-profile message? [Consistency, Spec §User Story 2, §FR-010, §SC-002, §SC-003] (Reviewer: User Story 2 says the CLI keeps its output, yet FR-010 changes the unknown-profile text (asserted in `test/cli-commands.test.js`) and FR-002 drops `slicerm` from the public `RULES` and `rules --format json`, and neither change is carved out of the compatibility claims.)
- [x] CHK013 Is `tier: 'core'` for every catalogue rule consistent across `RULES`, the registry host, findings and the rules reference? [Consistency, Spec §FR-001, §FR-003, §FR-021, §FR-022]
- [x] CHK014 Are the order of resolving severities, the workshop demotion and `accepted()` consistent, so acceptance never changes a severity? [Consistency, Spec §FR-011]

## Measurability

- [x] CHK015 Can each success criterion be checked by a test or a recorded measurement (bundle bytes, bench tables, example sweep)? [Measurability, Spec §SC-001 to §SC-005, §FR-023, §FR-024]
- [ ] CHK016 Are the issue's eleven acceptance criteria each traceable to a requirement or a user story scenario? [Coverage, Spec §User Stories 1 to 5, §FR-001 to §FR-024] (Reviewer: the issue criterion on the bundle budget (60,000 bytes, three buttons) is traced to FR-023 and User Story 2 at 64,000 bytes and four buttons, and the spec does not record the departure.)
