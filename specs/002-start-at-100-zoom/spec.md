# Feature Specification: Start diagrams at 100% zoom

**Feature Branch**: `002-start-at-100-zoom`  
**Created**: 2026-12-05  
**Status**: Draft  
**Input**: User description: "Start diagrams at 100% zoom instead of fit. GitHub issue 73: https://github.com/bytesbybrandon/eventline/issues/73. The diagram board starts in fit mode, which shrinks larger models until they are hard to read. Start new views at 100% zoom instead, so the diagram is legible by default. Keep fit available through the existing fit button and the 0 key. The zoom badge should show 100% on load. Small diagrams that already fit may still be preferable in fit mode; scope that decision in the spec."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Readable default (Priority: P1)

As a person opening the playground or app with a non-trivial diagram, I see the diagram at actual size so labels and structure are readable without an extra zoom action.

**Why this priority**: The reported problem is unreadable default rendering for larger models.

**Independent Test**: Load a model whose natural width exceeds the board width and confirm the board opens at 100% zoom with horizontal/vertical scrolling available.

**Acceptance Scenarios**:

1. **Given** a diagram whose natural size is larger than the board viewport, **When** the board first renders in a newly mounted board, **Then** the SVG is displayed at 100% scale (natural pixel size) and the zoom badge shows `100%`.
2. **Given** a diagram whose natural size is larger than the board viewport, **When** the board renders at 100%, **Then** the board remains scrollable/pannable so the user can inspect off-screen content.

---

### User Story 2 - Fit remains available (Priority: P2)

As a person who wants an overview, I can switch to fit mode using the existing controls and return to 100%.

**Why this priority**: Fit is useful for overview; removing it would regress existing workflows.

**Independent Test**: After load, click Fit and confirm fit mode; press `0` and confirm fit mode; use `+`/`-`/Ctrl+wheel to return to manual zoom.

**Acceptance Scenarios**:

1. **Given** a rendered board in default 100% mode, **When** the user activates the Fit control, **Then** the board enters fit mode and the SVG scales to fit the available width.
2. **Given** a rendered board in manual zoom mode, **When** the user presses `0`, **Then** the board enters fit mode.
3. **Given** a rendered board in fit mode, **When** the user zooms in/out with existing zoom controls, **Then** the board switches to manual mode at the requested scale.

---

### User Story 3 - Small diagrams are not worse (Priority: P3)

As a person viewing a small diagram, I see a sensible default without unnecessary tiny rendering.

**Why this priority**: Prevents a quality regression for small models.

**Independent Test**: Load a small model narrower than the board and confirm the default is readable and the fit control still works.

**Acceptance Scenarios**:

1. **Given** a diagram whose natural size fits within the board viewport, **When** the board renders a new view, **Then** the diagram is shown at 100% (not scaled up) and is fully visible or easily discoverable.

### Edge Cases

- Manual zoom/pan position should not be unexpectedly reset by unrelated UI updates except explicit re-render/view changes that already redraw.
- The zoom badge must reflect actual scale in fit mode and `100%` when at 100%.
- Existing keyboard shortcuts (`+`, `-`, `0`) and Ctrl/Cmd+wheel behavior must keep working.
- The change applies to playground and app boards that share `mountPlayground`.
- Initial render defaults to 100%; user-selected fit/manual mode remains in effect for subsequent redraws in the same mounted board session.

## Clarifications

### Session 2026-12-05

- Q: Should small diagrams that fit the viewport default to fit or 100%? → A: 100% for all new views (no upscaling; consistent default).
- Q: Does "new view" mean every redraw resets zoom mode? → A: No, only initial board state defaults to 100%; existing mode persists across redraws.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A newly mounted board MUST default to manual 100% zoom mode, not fit mode.
- **FR-002**: The zoom badge MUST show `100%` when the default 100% view is displayed.
- **FR-003**: The existing Fit button MUST remain available and switch the board to fit mode when activated.
- **FR-004**: The existing `0` keyboard shortcut MUST continue to switch the board to fit mode.
- **FR-005**: Existing zoom-in/zoom-out controls (`+`, `-`, buttons, Ctrl/Cmd+wheel) MUST continue to work.
- **FR-006**: Fit mode MUST continue to scale the diagram to the board width as before.
- **FR-007**: The default 100% mode MUST NOT upscale small diagrams above their natural size.
- **FR-008**: The behavior MUST apply consistently to playground and app surfaces that use the shared playground renderer.
- **FR-009**: The system MUST preserve existing trace/selection/link/export behavior.

### Key Entities *(include if feature involves data)*

- **Board Zoom Mode**: Current board presentation state (`fit` or manual scale).
- **Zoom Scale**: Numeric scale factor; default for new view is `1` (100%).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Opening a large sample model shows zoom badge `100%` on initial render of a newly mounted board.
- **SC-002**: Initial render for a large model does not set fit mode.
- **SC-003**: Fit button and `0` key both produce fit mode after initial 100% render.
- **SC-004**: Existing playground/site tests pass, plus new tests cover default 100% and fit toggle behavior.
