# Research: Wheel scroll on focused board

- **Decision**: Handle wheel on board element only when `document.activeElement` is within board or board is active element; otherwise return without preventDefault.
- **Rationale**: Keeps page scroll normal when board not focused.
- **Alternatives considered**: global capture (rejected: swallows page scroll).

- **Decision**: Normalize delta by `deltaMode` (0 px, 1 line=16px, 2 page=board size).
- **Rationale**: cross-browser consistency.
- **Alternatives considered**: raw deltaY (rejected: inconsistent).

- **Decision**: Lock axis per gesture burst with 150ms idle reset.
- **Rationale**: avoids jitter; matches spec.
- **Alternatives considered**: per-event axis (rejected by spec).

- **Decision**: Resolve axis: if deltaX dominant and horizontal overflow -> x; else if both overflow use Shift for x else y; else overflow axis.
- **Rationale**: matches issue rules.
