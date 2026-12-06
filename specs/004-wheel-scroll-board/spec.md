# Feature Specification: Wheel scroll on focused board

**Feature Branch**: `004-wheel-scroll-board`  
**Created**: 2026-12-05  
**Status**: Draft  
**Input**: User description: "Scroll the event model with the wheel when the board is focused. GitHub issue 76: https://github.com/bytesbybrandon/eventline/issues/76. The board only overflows horizontally when the diagram is wider than the panel, and a plain wheel currently scrolls the page vertically. When the board has focus, resolve each wheel gesture to one axis, overflow-aware: if only one axis overflows, the wheel scrolls that axis; if both overflow, a plain wheel scrolls vertically and Shift plus wheel scrolls horizontally. Horizontal deltaX from a trackpad always scrolls horizontally. Keep Ctrl or Cmd plus wheel for zoom, and do not swallow wheel events when focus is elsewhere so the page still scrolls normally. Respect deltaMode for pixel, line and page deltas, and clamp at each end. Keep the arrow keys, touch scrolling and drag-to-pan as they are. Decide in the spec whether the axis choice locks for one gesture or is recomputed per event, and how the board behaves at an overflowing boundary where the axis can no longer move."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Scroll board with wheel (Priority: P1)

As a person focused on the board, I can use the mouse wheel/trackpad to pan the diagram without the page stealing the gesture.

**Why this priority**: Core issue; large diagrams are hard to inspect.

**Independent Test**: Focus board, wheel over wide diagram, board scrolls on the chosen axis.

**Acceptance Scenarios**:

1. **Given** board has focus and only horizontal overflow, **When** user wheels vertically, **Then** board scrolls horizontally.
2. **Given** board has focus and only vertical overflow, **When** user wheels vertically, **Then** board scrolls vertically.
3. **Given** board has focus and both axes overflow, **When** user wheels vertically (no Shift), **Then** board scrolls vertically.
4. **Given** board has focus and both axes overflow, **When** user holds Shift and wheels, **Then** board scrolls horizontally.
5. **Given** board has focus and trackpad produces `deltaX`, **When** user scrolls horizontally, **Then** board scrolls horizontally (when horizontal overflow exists).

---

### User Story 2 - Existing controls preserved (Priority: P2)

As a person using existing navigation, zoom and page scroll still work as before.

**Independent Test**: Ctrl/Cmd+wheel zooms; wheel outside/unfocused board scrolls page; arrow keys/drag/touch unchanged.

**Acceptance Scenarios**:

1. **Given** board has focus, **When** user Ctrl/Cmd+wheels, **Then** zoom behavior occurs (no scroll hijack).
2. **Given** board does not have focus, **When** user wheels over page, **Then** page scrolls normally.
3. **Given** board has focus, **When** user uses arrow keys/drag/touch, **Then** existing behavior unchanged.

### Edge Cases

- `deltaMode`: support pixel (0), line (1), page (2) by normalizing to pixels.
- Clamp at scroll bounds; no negative/overscroll beyond content.
- If chosen axis has no overflow, do not consume event for board scrolling (allow normal behavior only when not focused/handled appropriately). When focused, prefer scrolling an overflowing axis per rules; if no axis overflows, do not prevent page scroll.
- Gesture axis lock: lock axis for one wheel gesture burst (reset after 150ms idle) to avoid jitter.
- At overflowing boundary where locked axis can no longer move, clamp at end; do not switch axis mid-gesture.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When board has focus, wheel gestures MUST scroll the board by one resolved axis according to overflow rules.
- **FR-002**: If only one axis overflows, wheel MUST scroll that axis.
- **FR-003**: If both axes overflow, plain wheel MUST scroll vertically and Shift+wheel MUST scroll horizontally.
- **FR-004**: Horizontal `deltaX` input MUST scroll horizontally when horizontal overflow exists.
- **FR-005**: Ctrl/Cmd+wheel MUST remain zoom (existing behavior).
- **FR-006**: Wheel events MUST NOT be swallowed when board is not focused.
- **FR-007**: Delta values MUST respect `deltaMode` (pixel/line/page) and be clamped at scroll bounds.
- **FR-008**: Arrow keys, touch scrolling, and drag-to-pan MUST remain unchanged.
- **FR-009**: Axis choice MUST lock for one gesture burst and reset after idle gap.
- **FR-010**: At boundary, scrolling MUST clamp; no mid-gesture axis switch.

### Key Entities

- **WheelGestureState**: locked axis (`x|y|null`), last event timestamp.
- **BoardOverflow**: horizontal/vertical overflow booleans.

## Success Criteria *(mandatory)*

- **SC-001**: Focused board scrolls horizontally by wheel when only width overflows.
- **SC-002**: Ctrl/Cmd+wheel still zooms.
- **SC-003**: Unfocused wheel does not change board scroll.
- **SC-004**: Existing site tests pass; new tests cover wheel handler logic where practical.

## Clarifications

### Session 2026-12-05

- Q: Axis choice per event or per gesture? → A: Lock per gesture burst (reset after idle gap ~150ms).
- Q: At boundary where axis can no longer move? → A: Clamp at end; do not switch axis mid-gesture.
