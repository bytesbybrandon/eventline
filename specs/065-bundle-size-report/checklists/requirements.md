# Requirements Checklist: bundle sizes reported by CI, with fixed limits

**Purpose**: Check that the spec's requirements are complete, clear and testable before planning.
**Created**: 2026-12-24
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec name every place that states a bundle limit or size today, and say what each becomes? [Completeness, Spec §Why, §FR-001, §FR-008, §FR-009]
- [x] CHK002 Are all three bundles and their limits listed, with the reasoning for each limit? [Completeness, Spec §FR-002]
- [x] CHK003 Does the spec say what the report shows per bundle, and where it appears (job summary, log, comment)? [Completeness, Spec §FR-004, §FR-006]
- [x] CHK004 Is the archline read-only report present and is archline's code explicitly out of scope? [Completeness, Spec §FR-011]

## Clarity

- [x] CHK005 Is "size" defined exactly (gzip of the whole committed file) so the test and the report measure the same thing? [Clarity, Spec §FR-003, §FR-007]
- [ ] CHK006 Is the comparison point for "change" defined for pull requests and for pushes to `main`? [Clarity, Spec §FR-004, §Edge Cases] (Reviewer: §FR-004 and §Edge Cases say "the previous commit" on a push without saying whether that is the first parent of the pushed commit or the push's before commit, which differ when one push lands several commits.)
- [x] CHK007 Is the over-limit message's content specified (bundle, size, limit, limits file, owner's OK)? [Clarity, Spec §FR-003, §US3]

## Consistency

- [x] CHK008 Do the PERFORMANCE-STANDARDS.md, ARCHITECTURE.md and constitution requirements state the same rule (crossing or raising a limit needs the owner's OK)? [Consistency, Spec §FR-008, §FR-009]
- [x] CHK009 Is it consistent that growth under a limit passes in both `npm test` and the CI report? [Consistency, Spec §FR-003, §FR-005, §US1]

## Acceptance Criteria Quality

- [ ] CHK010 Can SC-001 (no bundle numbers outside the limits file) be checked with one search, with its exclusions named? [Measurability, Spec §SC-001] (Reviewer: §SC-001 leaves "dated records" undefined and names no search pattern, and bare numbers such as 4000 and 5000 already match unrelated tests like test/app-practice.test.js, so one git grep cannot decide it.)
- [x] CHK011 Is the single-comment behaviour measurable across two pushes? [Measurability, Spec §SC-002, §US2]

## Scenario and Edge Case Coverage

- [x] CHK012 Are a bundle at exactly its limit, a shrinking bundle, a new bundle and a missing bundle each covered? [Coverage, Spec §Edge Cases, §US2]
- [x] CHK013 Is a fork's pull request covered, so the comment cannot fail CI and the summary still appears? [Coverage, Spec §US2, §FR-006]
- [x] CHK014 Is it required that the table is written before the run fails over a limit? [Coverage, Spec §FR-005, §US3]

## Dependencies and Assumptions

- [ ] CHK015 Is the need for no new secret, and the token permission the comment needs, stated? [Assumption, Spec §FR-006, §Assumptions] (Reviewer: §FR-006 and §Assumptions say only "a token that may write pull request comments"; they do not name the job-level `pull-requests: write` permission that ci.yml's workflow-wide `contents: read` would otherwise deny, nor which job holds it.)
- [x] CHK016 Is the assumption that bundles are committed and need no build in CI stated and justified? [Assumption, Spec §Assumptions]
