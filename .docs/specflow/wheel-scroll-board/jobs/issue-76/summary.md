# specflow run: wheel-scroll-board

- Process: sdd
- Request: Scroll the event model with the wheel when the board is focused. GitHub issue 76: https://github.com/bytesbybrandon/eventline/issues/76. The board only overflows horizontally when the diagram is wider than the panel, and a plain wheel currently scrolls the page vertically. When the board has focus, resolve each wheel gesture to one axis, overflow-aware: if only one axis overflows, the wheel scrolls that axis; if both overflow, a plain wheel scrolls vertically and Shift plus wheel scrolls horizontally. Horizontal deltaX from a trackpad always scrolls horizontally. Keep Ctrl or Cmd plus wheel for zoom, and do not swallow wheel events when focus is elsewhere so the page still scrolls normally. Respect deltaMode for pixel, line and page deltas, and clamp at each end. Keep the arrow keys, touch scrolling and drag-to-pan as they are. Decide in the spec whether the axis choice locks for one gesture or is recomputed per event, and how the board behaves at an overflowing boundary where the axis can no longer move.
- Feature directory: specs/004-wheel-scroll-board
- Convergence rounds: 0
