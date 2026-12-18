# Requirements Quality Checklist: rule sets as extensions, and deprecation notes

**Purpose**: Check that the spec's requirements are complete, clear, consistent and measurable before planning.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec say where the host definition lives and which existing hosts (`lib/rules/profiles.js`, `lib/rules/extensions.js`) must be built from it? [Completeness, FR-001]
- [ ] CHK002 Is every eventmodeling and slicerm rule, `hotspot-open` and `deprecated-construct` included, assigned to exactly one set check? [Completeness, FR-002]
- [ ] CHK003 Are both run paths (no extensions, and with extensions) specified, including who runs the sets on each and that they run exactly once? [Completeness, FR-003, FR-004]
- [ ] CHK004 Are both kernel changes (read-only view across realms, skipping off rules in `runRules`) specified with their tests, docs and the 0.1.1 release note? [Completeness, FR-006, FR-006a]
- [ ] CHK005 Are all five deprecated constructs listed, with how a use is found and where each finding's line and subject come from? [Completeness, FR-012, FR-014]
- [ ] CHK006 Does the spec list every 1.23 effect the five constructs keep until 2.0? [Completeness, FR-017]

## Clarity

- [ ] CHK007 Is the `deprecated-construct` message given verbatim for each of the five constructs, including the three drafted ones? [Clarity, FR-014, Clarifications]
- [ ] CHK008 Is the `subject` of a system-block finding specified exactly, and is it clear why `statements()` is not changed? [Clarity, FR-014]
- [ ] CHK009 Is "turned on by the profiles" defined unambiguously for the `runRules` skip, including a check that reports other rules of its namespace? [Clarity, FR-006a, Edge Cases]
- [ ] CHK010 Is the test seam for recording a replacement specified so it is not a public option and is restored after the test? [Clarity, FR-016]

## Consistency

- [ ] CHK011 Is the one deliberate order change (Q3) stated consistently in User Story 2, FR-010, FR-011 and the Clarifications? [Consistency]
- [ ] CHK012 Do the bundle requirements (64,000-byte budget, registry, carrier and overlay messages still banned) agree with Q1's choice to keep the registry out of the browser? [Consistency, FR-019, Q1]
- [ ] CHK013 Does the skip (FR-006a) agree with User Story 2's "rule sets run once" with extensions, and with the kernel's documented behaviour it replaces? [Consistency, FR-004, FR-006a]

## Measurability

- [ ] CHK014 Can "identical to 1.23 field for field" be checked objectively, through the unchanged guarantee goldens and a with-extension comparison? [Measurability, FR-010, SC-002]
- [ ] CHK015 Are the measurements the PR must carry named: bundle before and after, bench before and after, and `check` with the example extension at 50x before and after the skip? [Measurability, FR-006a, FR-019, FR-020]
- [ ] CHK016 Is conformance success defined by a concrete test, with its samples and the fixture that supplies the version? [Measurability, FR-008, SC-003]
