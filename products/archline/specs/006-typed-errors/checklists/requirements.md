# Requirements Checklist: Typed service and unexpected errors

**Created**: 2026-12-22
**Feature**: [spec.md](../spec.md)

- [x] CHK001 Does every row in Current behavior map to exactly one acceptance scenario and one error kind? [Completeness, Spec §Current behavior]
- [x] CHK002 Is the rule that separates a user's eventline error from a parser bug (a numeric `line`) stated so it holds for both the pinned package and the vendored bundle? [Clarity, Spec §FR-003; parse throws only ParseError in 1.22.0, 1.28.1 and the vendored bundle]
- [x] CHK003 Are the fields of `ServiceError` and `UnexpectedError` consistent with the shared guide's Error Handling section, with each omission (correlation id, telemetry) justified? [Consistency, Spec §FR-001, Assumptions]
- [x] CHK004 Is it unambiguous which existing rejections keep their code and message, and is the one new rejection (`requirements: [null]`) called out as new? [Clarity, Spec §FR-004, FR-008]
- [x] CHK005 Are the CLI exit codes for the three kinds distinct from each other and from the usage error, and documented? [Measurability, Spec §FR-007; decided Q1 and Q5]
- [x] CHK006 Is the site's failure message specified for when it appears and what it says, so it can be checked without reading code? [Measurability, Spec §US2; storage notices moved to spec 007]
- [x] CHK007 Does the spec keep the P0 edit loop untouched, so the budget rule does not require bench tables? [Consistency, Spec §Assumptions]
- [x] CHK008 Can every new path be tested without a test-only hook in product code? [Testability, Plan §Approach notes]
