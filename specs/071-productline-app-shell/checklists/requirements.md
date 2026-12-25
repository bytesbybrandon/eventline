# Requirements Checklist: productline's app shell and the early test

**Purpose**: Test whether the requirements for lane C2 are complete, clear and consistent with spec 069 and the brief's early test before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does every step of the acceptance demo (typing followed within 300 ms, a moved box staying put, "behind" on a half-typed line, a reload keeping text, positions and choices, a second tab following) appear in an acceptance scenario? [Completeness, Spec §US2, §US3]
- [ ] CHK002 Is every path that names the old app folder (workspaces, `pages.json`, `build-pages.js` and its tests, `ci.yml` jobs and disclosure list, `pages.yml`, `scripts/dev.mjs`, archline's `dependencies.test.js`) covered by a requirement? [Completeness, Spec §FR-001 to §FR-010] (Reviewer: the docs and license pointers that name the old path, `AGENTS.md`, `AI_RULES.md`, `README.md`'s AGPL exception, `products/archline/README.md`, ADR-0021 and eventline's `docs/ARCHITECTURE.md`, plus `e2e/visual/run.mjs` and `capture-dyad.mjs`, have no requirement, and FR-008 does not say archline's part of `scripts/dev.mjs` moves too.)
- [x] CHK003 Does every store result (`storage`, `deleted`, `conflict`, `practice`, `newer`, `damaged`) have a stated on-screen outcome? [Completeness, Spec §FR-044, §Edge Cases]
- [x] CHK004 Is each "Waits for the app" row of spec 069's lane C1 table either required here or listed as out of scope? [Completeness, Spec §FR-030 to §FR-043, §Out of scope]
- [ ] CHK005 Are the archline buttons and tabs the productline build leaves out named, with where their jobs go? [Completeness, Spec §FR-050] (Reviewer: FR-050 omits the header's Focus and docs items, the logo's "archline home" link and ArchReference's `docs/arch-language` link, which 404 once FR-004 drops the docs, and it gives no destination for Reset.)

## Clarity

- [x] CHK006 Is "behind" defined well enough to test: when it shows, what it says, and when it goes? [Clarity, Spec §FR-031, §US2-3, §US2-4]
- [ ] CHK007 Is the 300 ms measured from a stated moment to a stated observable change, on named models? [Clarity, Spec §SC-001, §US2-1] (Reviewer: SC-001 and US2-1 name no clock, so a Playwright `expect` poll, whose steps are 100 to 1000 ms, would measure differently from an in-page timer, and neither says whether the timing spec runs in CI's image.)
- [ ] CHK008 Is it unambiguous which project opens at `/productline/app/`, and when a new project is first saved? [Clarity, Spec §FR-020] (Reviewer: FR-020 does not say whether "saved at its first change" means `create` on the first key or at the burst's end, though `writeBurst` on an unsaved record returns `deleted`, and it names no field of `productline.v1.meta`.)
- [ ] CHK009 Is "beside the canvas" stated for narrow screens as well as wide ones? [Clarity, Spec §FR-022] (Reviewer: archline's left drawer starts closed below 1024 px (`Index.tsx` `leftOpen`), so FR-022 contradicts US1-2's "the text box stays in view beside it" on narrow screens, and no narrow behaviour is stated.)
- [x] CHK010 Is what "unchanged" means for archline's build checkable (which tests, which files must not change)? [Clarity, Spec §FR-003, §SC-003]

## Consistency

- [ ] CHK011 Are the burst, undo and two-tab requirements consistent with spec 069's store contract, including that a second tab follows only when a burst ends? [Consistency, Spec §FR-040 to §FR-043, §Assumptions] (Reviewer: FR-043 says end the burst and then take the stored record, but when that flush returns `conflict` taking the stored record drops this tab's text against spec 069 FR-025, and `history.external` discards the flush result, so the order needs a rule.)
- [ ] CHK012 Is the boundary rule for `productline-project` consistent with the existing one for `archline-axi`? [Consistency, Spec §FR-010, §FR-011, §D4] (Reviewer: the engine has two adapter files, `src/lib/archline.ts` and `src/lib/engine.ts`, not one as D4 and Key Entities say, and FR-011 does not mirror the `adapters` pattern that keeps views off `@/lib/persistence` and `@/lib/engine`.)
- [x] CHK013 Do the Clarifications, Out of scope and requirements agree on links, the project list and the retyped-name offer? [Consistency, Spec §Clarifications, §FR-024, §Out of scope]

## Acceptance Criteria Quality

- [ ] CHK014 Is each success criterion checkable by a named command, test or CI job? [Measurability, Spec §SC-001 to §SC-005] (Reviewer: SC-002 is a coverage claim with no command, its "and a full storage, shown with" clause is ambiguous, and it leaves FR-044's on-screen `newer` and `damaged` outcome untested because the store's tests cannot reach the UI.)
- [ ] CHK015 Does the spec say what happens if the pixel checks fail after the move, and who decides? [Measurability, Spec §FR-003, §Clarifications] (Reviewer: FR-003 and the Clarifications say the work stops and is reported, but not to whom or who decides what happens next.)
