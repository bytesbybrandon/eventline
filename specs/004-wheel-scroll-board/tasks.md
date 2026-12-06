# Tasks: Wheel scroll on focused board

**Input**: Design documents from `/specs/004-wheel-scroll-board/`

## Phase 1: Setup
- [x] T001 Review current wheel/zoom handler in `site/playground.js`

## Phase 2: Foundational
- [x] T002 Add wheel delta normalization and gesture-axis state (`WheelGestureState.axis`, `WheelGestureState.lastTs`) in `site/playground.js` (data-model.md)

## Phase 3: User Story 1 - Scroll board with wheel (P1) 🎯 MVP
- [x] T003 [US1] Implement focused overflow-aware axis resolution and board scrolling in `site/playground.js` (contract: contracts/board-zoom.md)
- [x] T004 [US1] Handle deltaX/Shift/both-axis rules and clamp bounds in `site/playground.js`

## Phase 4: User Story 2 - Existing controls preserved (P2)
- [x] T005 [US2] Preserve Ctrl/Cmd zoom and ignore unfocused wheel in `site/playground.js`
- [x] T006 [US2] Add site test asserting wheel handler guards/focus logic presence in `test/site.test.js`

## Phase 5: Polish
- [x] T007 [P] Rebuild `site/eventline.js` via `node scripts/build-site.js`
- [x] T008 Run `node --test test/site.test.js` and `npm test`

## Dependencies & Execution Order
Phase 1->2->3->4->5. T002 blocks T003-T05.
