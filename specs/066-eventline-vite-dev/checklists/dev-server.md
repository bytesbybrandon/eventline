# Requirements Checklist: dev server with live reload

**Purpose**: Test whether the requirements for the eventline dev server are complete, clear and consistent before planning.
**Created**: 2026-12-24
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is the command, the directory it runs in and the address it serves fully specified? [Completeness, Spec §FR-001] (Reviewer: FR-001 gives no port or host, the port lives only in Clarifications, and nothing says what happens when the port is taken, where Vite silently moves to the next one.)
- [x] CHK002 Is the source of the base path named, rather than written as a literal? [Completeness, Spec §FR-001]
- [x] CHK003 Are all three outcomes of a `lib/` change specified: success, failure and a change during a build? [Completeness, Spec §FR-004, §FR-005]
- [x] CHK004 Is what must not change (the bundler, the production site, the Pages workflow, the npm package) listed? [Completeness, Spec §FR-006, §FR-007]
- [x] CHK005 Is the documentation change and its location required? [Completeness, Spec §FR-008]

## Clarity

- [x] CHK006 Is "live reload" defined as a full page reload rather than hot replacement? [Clarity, Spec §Assumptions]
- [ ] CHK007 Is the behavior of `site/` writes made by `build-site.js` during a build unambiguous? [Clarity, Spec §FR-004, §Edge Cases] (Reviewer: FR-004 suppresses a contributor's own `site/` edit made during a build, and when that build fails FR-005 means it never reloads, which no requirement states.)
- [x] CHK008 Is the 404 behavior for unknown paths stated in a testable way? [Clarity, Spec §FR-002]

## Consistency

- [ ] CHK009 Do US2's scenarios agree with FR-004 on how many builds and reloads happen? [Consistency] (Reviewer: FR-004 says each successful build reloads once, while US2 scenario 2 says only the last build reloads, and neither says what happens when the first build succeeds and the queued one fails.)
- [x] CHK010 Does the port clarification agree with the editor preview edge case? [Consistency, Spec §Clarifications, §Edge Cases]
- [x] CHK011 Does FR-006 agree with Principle III, which keeps one implementation for browser and CLI? [Consistency, Constitution §III]

## Acceptance Criteria Quality

- [x] CHK012 Are SC-001 to SC-005 measurable against named files, commands or browser state? [Measurability]
- [x] CHK013 Does SC-003 name every bundle whose size is compared? [Measurability, Spec §SC-003]

## Scenario and Edge Case Coverage

- [x] CHK014 Is a request for the server root `/` covered? [Coverage, Spec §Edge Cases]
- [x] CHK015 Are links that leave the eventline site, such as `docs/`, covered? [Coverage, Spec §Edge Cases]
