# Tasks: Fit-height mode beside fit-width

**Input**: Design documents from `/specs/003-fit-height-mode/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/board-zoom.md, quickstart.md

## Phase 1: Setup

- [x] T001 Review existing zoom implementation in `site/playground.js`, `site/playground.css`, `site/index.html`, `site/app/index.html`, `test/site.test.js`

## Phase 2: Foundational

- [x] T002 Refactor zoom state to `BoardZoomState.mode` (`manual|fit-width|fit-height`) and `BoardZoomState.scale` in `site/playground.js` (data-model.md: BoardZoomState.mode, BoardZoomState.scale)
- [x] T003 [P] Update board fit CSS/classes for width/height fit modes in `site/playground.css` and initial markup in `site/index.html` and `site/app/index.html` (data-model.md: ZoomControlsUI)

## Phase 3: User Story 1 - Fit tall diagrams by height (P1) 🎯 MVP

- [x] T004 [US1] Implement fit-height sizing/badge (`Fit height NN%`) in `site/playground.js` (contract: contracts/board-zoom.md)
- [x] T005 [US1] Add Fit height control and wire click handler in `site/index.html`, `site/app/index.html`, `site/playground.js`

## Phase 4: User Story 2 - Fit width remains clear and available (P2)

- [x] T006 [US2] Rename/keep fit-width control and badge (`Fit width NN%`) preserving `0` shortcut in `site/playground.js`, `site/index.html`, `site/app/index.html`
- [x] T007 [US2] Add site tests for default 100%, fit-width and fit-height controls/badges in `test/site.test.js`

## Phase 5: User Story 3 - Modes mutually exclusive (P3)

- [x] T008 [US3] Enforce mutual exclusivity and add `9` shortcut + manual override behavior in `site/playground.js`
- [x] T009 [US3] Recompute active fit mode on resize via ResizeObserver in `site/playground.js`

## Phase 6: Polish

- [x] T010 [P] Rebuild bundle with `node scripts/build-site.js` (`site/eventline.js`)
- [x] T011 Run `node --test test/site.test.js` and `npm test`

## Dependencies & Execution Order

- Phase 1 -> Phase 2 -> US1 -> US2/US3 -> Polish.
- T002 blocks T004-T009.

## Parallel Opportunities

- T003 parallel with T002 (different files) then integrate.
- T010 after code complete.

## Implementation Strategy

MVP: T001-T005 gives fit-height. Then add width-label/shortcut exclusivity/tests/resize.
