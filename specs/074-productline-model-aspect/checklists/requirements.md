# Requirements quality checklist: the Model aspect, slice 1

**Purpose**: check that the spec's requirements are complete, clear, consistent and testable before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does every behaviour of eventline's app that the spec puts in slice 1 have a requirement, and does every row of parity.md marked "same" trace to one? [Completeness, parity.md] (Reviewer: parity P03 and P04's editor focus and P10's undo reopening the deleted project live only in scenarios, not in FR-013 or FR-016, and `app-editor.test.js`'s destroy case has no scenario although FR-062 requires one per case.)
- [ ] CHK002 Are the outcomes of every store result met by a menu action (rename, duplicate, delete, undo of a delete) specified, including `storage`, `deleted` and `conflict`? [Completeness, FR-013 to FR-016, Edge Cases] (Reviewer: only the burst's results before a delete and a failed restore are specified; the results of rename's write, duplicate's insert and remove itself (`storage`, `deleted`, `practice`) have no outcome in FR-014 to FR-016 or Edge Cases.)
- [x] CHK003 Are the later slices' contents listed so that every eventline app behaviour outside slice 1 has a slice, or is named out of scope? [Completeness, Slices]
- [x] CHK004 Is the editor's place specified for both the Model alone and Architecture on, at every width spec 071 covers? [Completeness, User Story 5, FR-020]

## Clarity

- [ ] CHK005 Is "the last text that parsed" defined for completion names when another tab changes the text? [Clarity, FR-030, Edge Cases] (Reviewer: Edge Cases says the names come from "the last text that parsed in this tab" but not whether another tab's text, once FR-043 loads it into this tab, counts as parsed in this tab.)
- [ ] CHK006 Is each saved state in the header ("Draft", "Saving", "Saved", "Not saved") tied to an observable condition of the store or the burst? [Clarity, FR-017] (Reviewer: FR-017 ties "Not saved" to "spec 071's outcomes" without saying whether a pending `conflict` or `deleted` shows it, or how it relates to the header's existing storage warning badge.)
- [ ] CHK007 Is "only the lines that change are replaced" for Format stated so a test can check it? [Clarity, FR-050, User Story 4] (Reviewer: User Story 4 scenario 1 and FR-050 give no observable test for "only the lines that change are replaced", such as the edit range equalling `replaceAll`'s Edit.)
- [x] CHK008 Are the three open markers each phrased with options whose choice changes a requirement or a test? [Clarity, FR-001, User Story 1]

## Consistency

- [x] CHK009 Do the undo rules (browser undo inside the editor, project undo outside) agree with spec 069 FR-021 and spec 071 FR-040? [Consistency, D6, FR-023]
- [ ] CHK010 Does the 140 ms status pause agree with spec 069 FR-012, and does the single parse per pause agree with Architecture's redraw of spec 071 FR-030? [Consistency, FR-053] (Reviewer: with Architecture on, `use-project`'s redraw already parses at each 140 ms pause, and FR-053 does not say the status and names share that parse, so two or three parses per pause stay possible.)
- [ ] CHK011 Does the projects menu's practice rule agree with whichever of spec 069 User Story 2 or spec 071 User Story 5 the answer picks? [Consistency, User Story 1 scenario 8] (Reviewer: parity.md P14 marks practice attempts "different, practice stays in eventline's app", which presumes the leave-out answer, while question 4 recommends listing them per spec 069 User Story 2.)

## Measurability

- [ ] CHK012 Are the 50 ms paint and 300 ms status budgets each defined with the model, the clock and the environment they are measured in? [Measurability, SC-002, SC-003] (Reviewer: SC-002's "30 kB model" is not a named fixture, and SC-003 names only the models, not the clock or the environment.)
- [x] CHK013 Is the route weight requirement stated with the ceiling, the routes and the before and after report? [Measurability, FR-060, SC-006]
- [x] CHK014 Is "archline's app stays as it is" checkable by named suites, the reference folder and the module graph check? [Measurability, FR-007, FR-061]

## Scope and dependencies

- [x] CHK015 Are the dependencies on eventline's files (the kept logic, its tests, eventline's app loading it) stated with what must not change? [Dependencies, FR-001, FR-004, FR-063]
- [x] CHK016 Is the `eventline-axi` version the app uses in this slice, and the slice that changes it, stated? [Dependencies, FR-006, Assumptions, D7]
