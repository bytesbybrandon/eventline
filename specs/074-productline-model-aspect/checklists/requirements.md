# Requirements quality checklist: the Model aspect, slice 1

**Purpose**: check that the spec's requirements are complete, clear, consistent and testable before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does every behaviour of eventline's app that the spec puts in slice 1 have a requirement, and does every row of parity.md marked "same" trace to one? [Completeness, parity.md]
- [ ] CHK002 Are the outcomes of every store result met by a menu action (rename, duplicate, delete, undo of a delete) specified, including `storage`, `deleted` and `conflict`? [Completeness, FR-013 to FR-016, Edge Cases]
- [ ] CHK003 Are the later slices' contents listed so that every eventline app behaviour outside slice 1 has a slice, or is named out of scope? [Completeness, Slices]
- [ ] CHK004 Is the editor's place specified for both the Model alone and Architecture on, at every width spec 071 covers? [Completeness, User Story 5, FR-020]

## Clarity

- [ ] CHK005 Is "the last text that parsed" defined for completion names when another tab changes the text? [Clarity, FR-030, Edge Cases]
- [ ] CHK006 Is each saved state in the header ("Draft", "Saving", "Saved", "Not saved") tied to an observable condition of the store or the burst? [Clarity, FR-017]
- [ ] CHK007 Is "only the lines that change are replaced" for Format stated so a test can check it? [Clarity, FR-050, User Story 4]
- [ ] CHK008 Are the three open markers each phrased with options whose choice changes a requirement or a test? [Clarity, FR-001, User Story 1]

## Consistency

- [ ] CHK009 Do the undo rules (browser undo inside the editor, project undo outside) agree with spec 069 FR-021 and spec 071 FR-040? [Consistency, D6, FR-023]
- [ ] CHK010 Does the 140 ms status pause agree with spec 069 FR-012, and does the single parse per pause agree with Architecture's redraw of spec 071 FR-030? [Consistency, FR-053]
- [ ] CHK011 Does the projects menu's practice rule agree with whichever of spec 069 User Story 2 or spec 071 User Story 5 the answer picks? [Consistency, User Story 1 scenario 8]

## Measurability

- [ ] CHK012 Are the 50 ms paint and 300 ms status budgets each defined with the model, the clock and the environment they are measured in? [Measurability, SC-002, SC-003]
- [ ] CHK013 Is the route weight requirement stated with the ceiling, the routes and the before and after report? [Measurability, FR-060, SC-006]
- [ ] CHK014 Is "archline's app stays as it is" checkable by named suites, the reference folder and the module graph check? [Measurability, FR-007, FR-061]

## Scope and dependencies

- [ ] CHK015 Are the dependencies on eventline's files (the kept logic, its tests, eventline's app loading it) stated with what must not change? [Dependencies, FR-001, FR-004, FR-063]
- [ ] CHK016 Is the `eventline-axi` version the app uses in this slice, and the slice that changes it, stated? [Dependencies, FR-006, Assumptions, D7]
