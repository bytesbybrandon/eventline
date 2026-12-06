# Data Model: Fit-height mode beside fit-width

## Entities

### BoardZoomState
- **Fields**:
  - `mode`: `'manual' | 'fit-width' | 'fit-height'` (default `'manual'`)
  - `scale`: number (manual only; default `1`)
- **Validation Rules**:
  - Modes mutually exclusive.
  - Manual zoom clamps as before (0.2..3).
  - Fit-width scale = boardWidth / naturalWidth.
  - Fit-height scale = boardHeight / naturalHeight.
- **Transitions**:
  - manual --0/Fit width--> fit-width
  - manual/fit-width --9/Fit height--> fit-height
  - fit-* --+/ -/wheel/zoom buttons--> manual

### ZoomControlsUI
- **Fields**: Fit width button pressed state, Fit height button pressed state, badge text, board fit class/data attribute.
- **Validation Rules**: badge shows `Fit width NN%` / `Fit height NN%` / `NN%`.
