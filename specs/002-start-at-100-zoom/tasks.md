# Tasks: Start diagrams at 100% zoom

**Input**: Design documents from `/specs/002-start-at-100-zoom/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/board-zoom.md, quickstart.md

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Confirm affected surface and baseline behavior in `site/playground.js`, `site/index.html`, `site/app/index.html`, and `test/site.test.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

- [x] T002 Update initial board zoom state default to manual 100% (`BoardZoomState.mode`, `BoardZoomState.scale`) in `site/playground.js`
- [x] T003 Align initial board/zoom control markup to 100% manual state (`ZoomControlsUI` class/pressed/label) in `site/index.html` and `site/app/index.html`

**Checkpoint**: New mounts start at 100%; existing controls still wired.

---

## Phase 3: User Story 1 - Readable default (Priority: P1) 🎯 MVP

**Goal**: Newly mounted boards render at natural 100% size with readable default.
**Independent Test**: Load playground/app board and confirm zoom badge shows `100%`, board is not fit mode, and SVG uses natural size.

- [x] T004 [US1] Ensure draw/render path preserves 100% default on initial mount (no forced fit) while keeping redraw mode persistence in `site/playground.js` (data-model.md: `BoardZoomState.mode`, `BoardZoomState.scale`)
- [x] T005 [P] [US1] Add/adjust site test asserting initial zoom badge/state is 100% (not fit) in `test/site.test.js`

**Checkpoint**: US1 independently verifiable.

---

## Phase 4: User Story 2 - Fit remains available (Priority: P2)

**Goal**: Fit control and `0` key still enter fit mode; manual zoom controls still work.
**Independent Test**: From default 100%, activate Fit and press `0` after manual zoom; confirm fit mode and badge behavior.

- [x] T006 [US2] Verify/adjust Fit button and `0` keyboard handling remain functional with manual default in `site/playground.js` (contract: `contracts/board-zoom.md`)
- [x] T007 [P] [US2] Add/adjust site test covering Fit toggle/shortcut behavior from 100% default in `test/site.test.js`

**Checkpoint**: US2 independently verifiable.

---

## Phase 5: User Story 3 - Small diagrams are not worse (Priority: P3)

**Goal**: Small diagrams default to 100% without upscaling.
**Independent Test**: Render a small model and confirm badge `100%` and no fit/upscale.

- [x] T008 [US3] Confirm small-diagram default uses natural scale (no upscale) and document/encode expectation in `site/playground.js` and `test/site.test.js` (data-model.md: `BoardZoomState.scale`)

**Checkpoint**: US3 independently verifiable.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T009 [P] Rebuild browser bundle after playground changes in `site/eventline.js` via `scripts/build-site.js`
- [x] T010 Run targeted and full verification (`node --test test/site.test.js`, `npm test`) and record results in `specs/002-start-at-100-zoom/quickstart.md`

## Dependencies & Execution Order

- Phase 1 -> Phase 2 -> US1 (MVP) -> US2 -> US3 -> Polish.
- T002/T003 block user story verification.
- T005 and T007 can run in parallel after their implementation tasks touch different assertions/sections.

## Parallel Opportunities

- US1 test (T005) parallel with US2 code adjustment only if files don't conflict; safest after T004.
- T007 parallel with T008 once T006 done.

## Implementation Strategy

### MVP First (User Story 1)

1. T001-T003
2. T004-T005
3. Validate US1, then proceed to US2/US3

### Incremental Delivery

Deliver default 100% first, then confirm fit/shortcuts, then small-diagram confidence and full tests.
