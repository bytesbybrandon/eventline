# Requirements Quality Checklist: Load diagram kinds on demand

**Purpose**: Check that the spec's requirements are complete, clear, consistent and testable before planning.
**Created**: 2026-12-20
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec name every part that leaves `site/eventline.js` and every part that stays, so a reviewer can tell from the text alone where each module of `lib/diagram/` ends up? [Completeness, FR-001, FR-002, Key Entities] (Reviewer: No requirement says where `lib/diagram/layout.js` ends up (it leaves with `layoutLayered`), nor which modules the main bundle replaces with stubs (`system.js`, `export.js`, `graph.js`), nor that `kinds.js`, `links.js` and `index.js` stay (FR-001, FR-002, Key Entities).)
- [x] CHK002 Does the spec list every condition that requests `site/diagrams.js` and every condition that must not, including a model that does not parse, has nothing to draw, or has only a disabled tab? [Completeness, FR-005, Edge Cases]
- [x] CHK003 Does the spec name every page caller of `render()` and `check()` that must handle `NOT_LOADED` (board, SVG download, `drawStatic`, practice findings), with no caller left out? [Completeness, FR-007]
- [x] CHK004 Are all the places that state a bundle budget named, so none is left at 66 kB (test, PERFORMANCE-STANDARDS.md, ARCHITECTURE.md, constitution, bench output)? [Completeness, FR-010, FR-013]

## Clarity

- [x] CHK005 Is `NOT_LOADED` defined precisely: which calls throw it, its `code`, and that it is never turned into a missing diagram or an empty result? [Clarity, FR-002, Edge Cases]
- [ ] CHK006 Is "shows that the diagram is loading" and the failed-load error defined well enough to test, including where it appears and what keeps working? [Clarity, FR-007, FR-008] (Reviewer: When `check()` is the only call that needs the file (board tab, links off, a model with an `@link` to a non-board diagram) the board is already drawn, and FR-007 and FR-008 do not say what the findings list shows while loading or after a failure, and FR-008 does not say whether the board with links on counts as the board tab that keeps working.)
- [ ] CHK007 Is the shared-module mechanism specified concretely (which modules, one window global, reuse of the externals map) rather than as a general loader? [Clarity, FR-003] (Reviewer: FR-003 lists the shared modules with "such as" and leaves out `lib/keywords.js`, which `system.js` needs, and it names neither the window global nor how the main bundle exposes modules that its require shim keys by number.)
- [x] CHK008 Is "unchanged" for the `layoutLayered` and `renderGraph` move defined so a reviewer can verify it from the diff? [Clarity, FR-014, FR-015]

## Consistency

- [x] CHK009 Does the amended acceptance wording in Clarifications agree with FR-005 and User Stories 1 and 3 on when the split file may be requested? [Consistency, Clarifications, FR-005]
- [x] CHK010 Do the budgets in Clarifications, FR-010 and SC-001 agree with the measured sizes in the Measurements section? [Consistency, Q5 answer, SC-001]
- [x] CHK011 Is the promise that npm users see no change (FR-004) consistent with the approved `lib/` move (FR-015)? [Consistency]

## Testability and coverage

- [x] CHK012 Can the freshness requirement be checked without a browser, and does it cover a fixture with `@link` to a non-board diagram, three formats, and links on and off? [Measurability, FR-011, SC-003]
- [x] CHK013 Is the "no request before it is needed" outcome measurable in a real browser, with a stated way to observe requests? [Measurability, SC-002, User Story 1]
- [ ] CHK014 Are the race and repeat cases (tab switch during a load, two boards on one page, a retry after a failure, a page that already has `window.eventlineDiagrams`) covered by requirements, not only listed as edge cases? [Coverage, Edge Cases, FR-006, FR-007] (Reviewer: Tab switch, two boards and retry are covered by FR-006 and FR-007, but a page that already has `window.eventlineDiagrams` appears only in Edge Cases, and nothing bounds the retry to once per failure when every edit of a model with a non-board `@link` would start a new load while offline.)
- [x] CHK015 Is the P0 edit loop protected by a stated requirement that the board path without links stays synchronous and adds no per-edit work? [Coverage, FR-009]
