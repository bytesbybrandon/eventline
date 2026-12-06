# Feature Specification: Fit-height mode beside fit-width

**Feature Branch**: `003-fit-height-mode`  
**Created**: 2026-12-05  
**Status**: Draft  
**Input**: User description: "Add a fit-height mode beside fit-width. GitHub issue 75: https://github.com/bytesbybrandon/eventline/issues/75. The current Fit button scales the diagram to the board width, which leaves tall models clipped or smaller than they could be. Add a fit-height mode that scales the diagram to the board height. Keep fit width available, and consider relabeling the two buttons \"Fit width\" and \"Fit height\" so the difference is clear. The zoom badge should name the active fit mode and its percentage. Keep fit width, fit height and manual zoom mutually exclusive, and recompute both fit modes on resize. Decide in the spec whether a third contain mode that fits both axes is worth adding, and which keyboard shortcut each mode gets."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fit tall diagrams by height (Priority: P1)

As a person viewing a tall diagram, I can fit it to the board height so the whole diagram is visible without manual guessing.

**Why this priority**: Core issue request; width-only fit fails for tall models.

**Independent Test**: Load a tall model, activate Fit height, confirm SVG scales to board height and badge shows fit-height mode with percentage.

**Acceptance Scenarios**:

1. **Given** a rendered diagram, **When** the user activates Fit height, **Then** the board enters fit-height mode and the SVG scales to fit the board height.
2. **Given** fit-height mode is active, **When** the board is resized, **Then** the diagram rescales to the new board height and the zoom badge percentage updates.

---

### User Story 2 - Fit width remains clear and available (Priority: P2)

As a person viewing a wide diagram, I can still fit by width and can tell which fit mode is active.

**Why this priority**: Preserves existing behavior while removing ambiguity.

**Independent Test**: Activate Fit width and confirm width-fit behavior, label, and badge.

**Acceptance Scenarios**:

1. **Given** a rendered diagram, **When** the user activates Fit width, **Then** the board enters fit-width mode and the SVG scales to fit board width.
2. **Given** either fit mode is active, **When** the user looks at controls/badge, **Then** the active mode is named clearly (Fit width / Fit height) and badge shows mode plus percentage.

---

### User Story 3 - Modes are mutually exclusive (Priority: P3)

As a person zooming, I never end up in ambiguous combined state.

**Why this priority**: Prevents confusing UI state.

**Independent Test**: Switch among fit width, fit height, and manual zoom; only one active at a time.

**Acceptance Scenarios**:

1. **Given** fit-width mode, **When** user activates fit-height, **Then** fit-width deactivates and fit-height activates.
2. **Given** any fit mode, **When** user zooms manually (`+`, `-`, Ctrl/Cmd+wheel), **Then** board returns to manual mode and fit buttons are not pressed.

### Edge Cases

- Badge in fit modes shows mode name and percentage (e.g. `Fit width 100%` / `Fit height 80%`).
- Resize recomputes percentage for active fit mode.
- Manual 100% default from #73 remains unchanged on initial mount.
- Small diagrams may scale down/up only within existing zoom constraints? Fit modes scale to axis; percentage reflects result (may be >100% or <100%). No separate cap beyond natural rendering; manual zoom remains clamped as before.
- Keyboard: `0` activates Fit width (backward compatible). `Shift+0`/`)` or another key? Use `H` is not used; but shortcuts must not interfere with typing in textarea. Existing shortcuts only fire when board focused and not in node; same rule applies.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a fit-height mode that scales the diagram to the board height.
- **FR-002**: System MUST keep fit-width mode available with existing width-fit behavior.
- **FR-003**: Fit width, fit height, and manual zoom modes MUST be mutually exclusive.
- **FR-004**: UI MUST label fit controls clearly as fit width and fit height (or equivalent clear labels).
- **FR-005**: Zoom badge MUST indicate active fit mode and its percentage when a fit mode is active.
- **FR-006**: Fit-width and fit-height scale/percentage MUST recompute on board resize while active.
- **FR-007**: Manual zoom controls (`+`, `-`, Ctrl/Cmd+wheel, zoom buttons) MUST continue to work and switch to manual mode.
- **FR-008**: Keyboard shortcut `0` MUST activate fit-width mode (backward compatible).
- **FR-009**: Keyboard shortcut `9` MUST activate fit-height mode when board has focus (no modifier, not while typing).
- **FR-010**: Initial mount default MUST remain manual 100% (issue #73 behavior unchanged).
- **FR-011**: No third "contain/both axes" mode is added in this change; may be considered later if needed.

### Key Entities

- **BoardZoomMode**: `manual | fit-width | fit-height`.
- **ZoomBadge**: Text showing percentage; for fit modes includes mode label.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Activating fit-height makes a tall diagram fit within board height and badge shows fit-height percentage.
- **SC-002**: Activating fit-width preserves previous width-fit behavior.
- **SC-003**: Only one fit/manual mode active at a time; tests cover mode switching.
- **SC-004**: Resizing board while in fit mode updates badge percentage.
- **SC-005**: Existing tests pass; new site tests cover fit-height control and shortcuts.

## Clarifications

### Session 2026-12-05

- Q: Add a third contain (fit both axes) mode now? → A: No; add only fit-height beside fit-width. Contain can be a later issue.
- Q: Keyboard shortcuts for fit modes? → A: `0` = fit width (keeps existing behavior), `9` = fit height.
- Q: Badge format? → A: `Fit width NN%` / `Fit height NN%` in fit modes; `NN%` in manual mode.
