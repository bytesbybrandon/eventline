# Requirements Checklist: productline paths

**Purpose**: Test whether the requirements for moving the site and the references to the productline repository are complete, clear and consistent before planning.
**Created**: 2026-12-22
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is every artifact location (products page, landing page and app, docs site) specified with its served path? [Completeness, Spec §FR-002, §Key Entities]
- [ ] CHK002 Are all the kinds of current files that carry the old address or repository name listed? [Completeness, Spec §FR-006]
- [ ] CHK003 Is the set of historical records that stay as written named exactly? [Completeness, Spec §FR-007]
- [ ] CHK004 Is the content of the products page specified (what it lists, what it links, what it must not name)? [Completeness, Spec §FR-003]
- [ ] CHK005 Are the checks that must cover the products page (accessibility, disclosure) named? [Completeness, Spec §FR-003, §FR-004]

## Clarity

- [ ] CHK006 Is it unambiguous which value in `pages.json` is the served repository path and which is the eventline path? [Clarity, Spec §FR-001]
- [ ] CHK007 Is "derived from `pages.json`" precise enough to say how the eventline folder in the artifact is computed? [Clarity, Spec §FR-002]
- [ ] CHK008 Is the exact old and new text of each replacement stated? [Clarity, Spec §FR-006]
- [ ] CHK009 Is it clear which links the crawl checks and which it leaves unchecked? [Clarity, Spec §SC-002]

## Consistency

- [ ] CHK010 Do the edge case on full addresses and the existing root-path test agree on what counts as a root path? [Consistency, Spec §Edge Cases, §FR-001]
- [ ] CHK011 Does the old-reference test's skip list match the historical records in FR-007? [Consistency, Spec §FR-007, §FR-008]
- [ ] CHK012 Do FR-005 and the constitution agree that the disclosure check is unchanged? [Consistency, Spec §FR-005]

## Acceptance Criteria Quality

- [ ] CHK013 Is SC-001 measurable against named pages and named failure signals? [Measurability, Spec §SC-001]
- [ ] CHK014 Does SC-003 include a negative check that the test can fail? [Measurability, Spec §SC-003]

## Scenario and Edge Case Coverage

- [ ] CHK015 Are both share link forms (landing page and app) covered? [Coverage, Spec §US1, §FR-011]
- [ ] CHK016 Are the consequences outside the repository (old links, npm trusted publisher, Search Console, published CLI rule links) recorded as clarifications or assumptions? [Coverage, Spec §Clarifications, §Assumptions]
