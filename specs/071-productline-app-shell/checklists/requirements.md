# Requirements Checklist: productline's app shell and the early test

**Purpose**: Test whether the requirements for lane C2 are complete, clear and consistent with spec 069 and the brief's early test before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does every step of the acceptance demo (typing followed within 300 ms, a moved box staying put, "behind" on a half-typed line, a reload keeping text, positions and choices, a second tab following) appear in an acceptance scenario? [Completeness, Spec §US2, §US3]
- [ ] CHK002 Is every path that names the old app folder (workspaces, `pages.json`, `build-pages.js` and its tests, `ci.yml` jobs and disclosure list, `pages.yml`, `scripts/dev.mjs`, archline's `dependencies.test.js`) covered by a requirement? [Completeness, Spec §FR-001 to §FR-010]
- [ ] CHK003 Does every store result (`storage`, `deleted`, `conflict`, `practice`, `newer`, `damaged`) have a stated on-screen outcome? [Completeness, Spec §FR-044, §Edge Cases]
- [ ] CHK004 Is each "Waits for the app" row of spec 069's lane C1 table either required here or listed as out of scope? [Completeness, Spec §FR-030 to §FR-043, §Out of scope]
- [ ] CHK005 Are the archline buttons and tabs the productline build leaves out named, with where their jobs go? [Completeness, Spec §FR-050]

## Clarity

- [ ] CHK006 Is "behind" defined well enough to test: when it shows, what it says, and when it goes? [Clarity, Spec §FR-031, §US2-3, §US2-4]
- [ ] CHK007 Is the 300 ms measured from a stated moment to a stated observable change, on named models? [Clarity, Spec §SC-001, §US2-1]
- [ ] CHK008 Is it unambiguous which project opens at `/productline/app/`, and when a new project is first saved? [Clarity, Spec §FR-020]
- [ ] CHK009 Is "beside the canvas" stated for narrow screens as well as wide ones? [Clarity, Spec §FR-022]
- [ ] CHK010 Is what "unchanged" means for archline's build checkable (which tests, which files must not change)? [Clarity, Spec §FR-003, §SC-003]

## Consistency

- [ ] CHK011 Are the burst, undo and two-tab requirements consistent with spec 069's store contract, including that a second tab follows only when a burst ends? [Consistency, Spec §FR-040 to §FR-043, §Assumptions]
- [ ] CHK012 Is the boundary rule for `productline-project` consistent with the existing one for `archline-axi`? [Consistency, Spec §FR-010, §FR-011, §D4]
- [ ] CHK013 Do the Clarifications, Out of scope and requirements agree on links, the project list and the retyped-name offer? [Consistency, Spec §Clarifications, §FR-024, §Out of scope]

## Acceptance Criteria Quality

- [ ] CHK014 Is each success criterion checkable by a named command, test or CI job? [Measurability, Spec §SC-001 to §SC-005]
- [ ] CHK015 Does the spec say what happens if the pixel checks fail after the move, and who decides? [Measurability, Spec §FR-003, §Clarifications]
