# Requirements Quality Checklist: Load diagram kinds on demand

**Purpose**: Check that the spec's requirements are complete, clear, consistent and testable before planning.
**Created**: 2026-12-20
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec name every part that leaves `site/eventline.js` and every part that stays, so a reviewer can tell from the text alone where each module of `lib/diagram/` ends up? [Completeness, FR-001, FR-002, Key Entities]
- [x] CHK002 Does the spec list every condition that requests `site/diagrams.js` and every condition that must not, including a model that does not parse, has nothing to draw, or has only a disabled tab? [Completeness, FR-005, Edge Cases]
- [x] CHK003 Does the spec name every page caller of `render()` and `check()` that must handle `NOT_LOADED` (board, SVG download, `drawStatic`, practice findings), with no caller left out? [Completeness, FR-007]
- [x] CHK004 Are all the places that state a bundle budget named, so none is left at 66 kB (test, PERFORMANCE-STANDARDS.md, ARCHITECTURE.md, constitution, bench output)? [Completeness, FR-010, FR-013]

## Clarity

- [x] CHK005 Is `NOT_LOADED` defined precisely: which calls throw it, its `code`, and that it is never turned into a missing diagram or an empty result? [Clarity, FR-002, Edge Cases]
- [ ] CHK006 Is "shows that the diagram is loading" and the failed-load error defined well enough to test, including where it appears and what keeps working? [Clarity, FR-007, FR-008] (Reviewer: FR-008 contradicts itself on the board with links on: its first bullet shows `Loading the diagram…` in place of the board, while its third says the board draws at once and only the link targets wait.)
- [x] CHK007 Is the shared-module mechanism specified concretely (which modules, one window global, reuse of the externals map) rather than as a general loader? [Clarity, FR-003]
- [x] CHK008 Is "unchanged" for the `layoutLayered` and `renderGraph` move defined so a reviewer can verify it from the diff? [Clarity, FR-014, FR-015]

## Consistency

- [x] CHK009 Does the amended acceptance wording in Clarifications agree with FR-005 and User Stories 1 and 3 on when the split file may be requested? [Consistency, Clarifications, FR-005]
- [x] CHK010 Do the budgets in Clarifications, FR-010 and SC-001 agree with the measured sizes in the Measurements section? [Consistency, Q5 answer, SC-001]
- [x] CHK011 Is the promise that npm users see no change (FR-004) consistent with the approved `lib/` move (FR-015)? [Consistency]

## Testability and coverage

- [x] CHK012 Can the freshness requirement be checked without a browser, and does it cover a fixture with `@link` to a non-board diagram, three formats, and links on and off? [Measurability, FR-011, SC-003]
- [x] CHK013 Is the "no request before it is needed" outcome measurable in a real browser, with a stated way to observe requests? [Measurability, SC-002, User Story 1]
- [x] CHK014 Are the race and repeat cases (tab switch during a load, two boards on one page, a retry after a failure, a page that already has `window.eventlineDiagrams`) covered by requirements, not only listed as edge cases? [Coverage, Edge Cases, FR-006, FR-007]
- [x] CHK015 Is the P0 edit loop protected by a stated requirement that the board path without links stays synchronous and adds no per-edit work? [Coverage, FR-009]
