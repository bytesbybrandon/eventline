# Requirements Checklist: kernel package

**Purpose**: Test whether the requirements for #156 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does each part in the issue's table (`ids`, `extension`, `overlay`, `diagnostics`, `profiles`, `conformance`) have at least one requirement naming what it exports? [Completeness, Spec §FR-002, §FR-003a, §FR-015] (Reviewer: FR-002 names the parts but not the exported names or signatures of the overlay merge, the scoped view, the source map, `@accept` resolution and profile resolution, which the Overlap section says #157 to #160 call.)
- [ ] CHK002 Does each of the six checks in the issue's Checks table, and the two profile load errors from #160, have an exact message and a scenario? [Completeness, Spec §US2, §US3, §FR-007] (Reviewer: US2.6 has no reachable scenario because FR-006 forbids an extension rule of tier `invariant`, and the exact wording for a cycle of three or more is not given.)
- [ ] CHK003 Is every field of an extension definition, of the host definition and of a rule specified as required or optional, with its allowed values? [Completeness, Spec §FR-006, §FR-007a] (Reviewer: Annotation `on` (required or optional), profile `includes`, `severity` and `demote` (optional, allowed values beyond `info`), the severity-map key form, and whether a host rule may have tier `invariant` or a `check` are not stated in FR-006 or FR-007a.)
- [ ] CHK004 Are all five conformance checks specified with a passing case and a failing case each? [Completeness, Spec §US6, §FR-015] (Reviewer: US6 has no failing scenario for the namespacing check, and FR-015 does not say what the namespacing check can catch that `defineExtension` does not already reject.)
- [ ] CHK005 Are the release-side requirements complete: the runtime dependency, the publish guard, `publishConfig.access`, the release order in CONTRIBUTING.md and the constitution amendment? [Completeness, Spec §FR-019, §FR-020] (Reviewer: FR-001 and FR-019 keep `private: true`, which makes `npm publish` refuse the kernel, and no requirement says when `private` is removed or what version the kernel first publishes at.)
- [ ] CHK006 Is the content of the example extension specified well enough for #157 to #160 to rely on (annotation, block, sidecar, rule, `example:strict`)? [Completeness, Spec §FR-016] (Reviewer: FR-016 does not name the example's annotation and its kinds, its block and sidecar syntax, its rule id, which eventline rule `example:strict` sets, or its `requires` range, so #157 to #160 cannot write fixtures against it.)

## Clarity

- [ ] CHK007 Is reference resolution unambiguous for each case: `#id`, a name, a name of an element that has an id, a kind restriction, two elements sharing an id, a name matching two kinds, and the suggestion rule? [Clarity, Spec §FR-005, §Edge Cases] (Reviewer: The ambiguous message is given only for two elements of one kind, so the wording for a name matching two kinds, three or more elements, or elements with no context is not specified (US3, Edge Cases).)
- [x] CHK008 Is the version and range grammar stated precisely enough to decide `^0.2`, `~1.2`, `^1`, and a pre-release host version? [Clarity, Spec §FR-008, §Edge Cases]
- [x] CHK009 Is it clear which entries a block or sidecar parser returns are element facts and which are statements, and what the duplicate-fact error says? [Clarity, Spec §FR-009, §Clarifications]
- [ ] CHK010 Is severity resolution order (includes, list order, severity maps, `demote`) and rule activation by profile stated so that two readers compute the same severity for the same list? [Clarity, Spec §FR-014, §US5] (Reviewer: FR-014 does not say whether `demote` applies before or after the same profile's `severity` map, what "the `core` profile" means for a non-eventline profile, or whether a list without `eventline:core` turns the core rules off.)

## Consistency

- [ ] CHK011 Are the Clarifications answers reflected without contradiction in the user stories, requirements, edge cases and assumptions? [Consistency, Spec §Clarifications, §FR-007a, §FR-009, §FR-014, §FR-015, §FR-019] (Reviewer: US1 names eventline's own rule sets in #161 as `defineExtension` authors, which contradicts Clarification Q6 and FR-006 reserving `eventline` to the host, and Q1's publish sequence cannot run while FR-019 keeps `private: true`.)
- [x] CHK012 Do the purity requirements agree: the pure `index.js`, the Node-only conformance subpath, and the strict sandbox for extensions? [Consistency, Spec §FR-001, §FR-015, §US1]
- [x] CHK013 Do the bundle requirements agree with each other and with the measured cost: only the id form module enters `site/eventline.js`, within 60,000 bytes gzip? [Consistency, Spec §FR-003, §FR-018, §US7]

## Measurability

- [ ] CHK014 Can each success criterion be checked by a test or a command with a pass or fail result? [Measurability, Spec §SC-001 to §SC-004] (Reviewer: SC-001 asks for a test for every #156 acceptance criterion, but the ARCHITECTURE.md, npm organisation and manual first-publish criteria cannot be checked by a test.)
- [x] CHK015 Is "no change for eventline users" stated as checkable outputs (examples' JSON, findings, diagrams, goldens, #154 tests)? [Measurability, Spec §FR-023, §SC-003]

## Scope

- [x] CHK016 Are #157 to #161's deliverables (syntax, folder loading, finding fields, rule-set move, registry in the bundle) explicitly kept out, with no requirement that builds them? [Scope, Spec §Assumptions, §Overlap]
