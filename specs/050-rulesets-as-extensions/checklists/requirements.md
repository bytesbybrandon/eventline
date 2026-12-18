# Requirements Quality Checklist: rule sets as extensions, and deprecation notes

**Purpose**: Check that the spec's requirements are complete, clear, consistent and measurable before planning.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec say where the host definition lives and which existing hosts (`lib/rules/profiles.js`, `lib/rules/extensions.js`) must be built from it? [Completeness, FR-001]
- [ ] CHK002 Is every eventmodeling and slicerm rule, `hotspot-open` and `deprecated-construct` included, assigned to exactly one set check? [Completeness, FR-002] (Reviewer: FR-002 never defines a set's members (for example, the rules of profile `eventmodeling` or `slicerm`) and does not name which rule carries each set's check.)
- [x] CHK003 Are both run paths (no extensions, and with extensions) specified, including who runs the sets on each and that they run exactly once? [Completeness, FR-003, FR-004]
- [ ] CHK004 Are both kernel changes (read-only view across realms, skipping off rules in `runRules`) specified with their tests, docs and the 0.1.1 release note? [Completeness, FR-006, FR-006a] (Reviewer: FR-006 and FR-006a give tests and docs, but no requirement records the 0.1.1 release note, and FR-006a's change for third-party checks (a skipped check on an off rule) needs one under Clarifications or FR-006a.)
- [ ] CHK005 Are all five deprecated constructs listed, with how a use is found and where each finding's line and subject come from? [Completeness, FR-012, FR-014] (Reviewer: FR-012 and FR-014 never say how a use is detected (for example, a non-empty `system.slo` or `system.regions`, a trigger with `type=ui`, a trigger with a `route`), although Key Entities says the list holds it.)
- [ ] CHK006 Does the spec list every 1.23 effect the five constructs keep until 2.0? [Completeness, FR-017] (Reviewer: FR-017 omits the containers diagram's group label, which prints the system regions (`lib/diagram/system.js`), and the `parse` text output's system lines are covered only by the general parse clause.)

## Clarity

- [x] CHK007 Is the `deprecated-construct` message given verbatim for each of the five constructs, including the three drafted ones? [Clarity, FR-014, Clarifications]
- [ ] CHK008 Is the `subject` of a system-block finding specified exactly, and is it clear why `statements()` is not changed? [Clarity, FR-014] (Reviewer: FR-014 gives the system subject, but `enrich` takes the subject only from `statements()` through `subjectAt`, so FR-003's "through `enrich` ... exactly as today" contradicts a carried subject, and the finding's `endLine` and `slice` are unstated.)
- [x] CHK009 Is "turned on by the profiles" defined unambiguously for the `runRules` skip, including a check that reports other rules of its namespace? [Clarity, FR-006a, Edge Cases]
- [ ] CHK010 Is the test seam for recording a replacement specified so it is not a public option and is restored after the test? [Clarity, FR-016] (Reviewer: FR-016 says a module seam that is restored, but names neither the module nor the list's shape, nor says it stays unreachable from `lib/index.js`'s exports.)

## Consistency

- [ ] CHK011 Is the one deliberate order change (Q3) stated consistently in User Story 2, FR-010, FR-011 and the Clarifications? [Consistency] (Reviewer: Q3 says `validate` output order changes, but FR-010 says field for field with no exception and FR-011 says `validate` output stays as on 1.23 apart from the catalogue entry only.)
- [x] CHK012 Do the bundle requirements (64,000-byte budget, registry, carrier and overlay messages still banned) agree with Q1's choice to keep the registry out of the browser? [Consistency, FR-019, Q1]
- [ ] CHK013 Does the skip (FR-006a) agree with User Story 2's "rule sets run once" with extensions, and with the kernel's documented behaviour it replaces? [Consistency, FR-004, FR-006a] (Reviewer: User Story 2 scenario 2 and FR-004 say the sets run exactly once with extensions under every profile, but under FR-006a and the `core` edge case they run zero times under `core`.)

## Measurability

- [x] CHK014 Can "identical to 1.23 field for field" be checked objectively, through the unchanged guarantee goldens and a with-extension comparison? [Measurability, FR-010, SC-002]
- [x] CHK015 Are the measurements the PR must carry named: bundle before and after, bench before and after, and `check` with the example extension at 50x before and after the skip? [Measurability, FR-006a, FR-019, FR-020]
- [x] CHK016 Is conformance success defined by a concrete test, with its samples and the fixture that supplies the version? [Measurability, FR-008, SC-003]
