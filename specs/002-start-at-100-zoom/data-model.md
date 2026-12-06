# Data Model: Start diagrams at 100% zoom

## Entities

### BoardZoomState
- **Fields**:
  - `mode`: `"fit" | "manual"` (default `"manual"` for newly mounted board)
  - `scale`: number (default `1`)
- **Relationships**:
  - Owned by one mounted playground board instance.
  - Controls SVG sizing class (`is-fit`) and zoom badge text.
- **Validation Rules**:
  - When `mode` is `manual`, SVG width/height use `natural * scale`.
  - When `mode` is `fit`, SVG uses CSS fit sizing and badge shows computed percent.
  - Initial render of new mount sets mode manual and scale 1.
- **State Transitions**:
  - `manual(1)` --Fit button/`0`--> `fit`
  - `fit` --`+`/`-`/Ctrl+wheel--> `manual(computed*factor)`
  - `manual(x)` --`+`/`-`/Ctrl+wheel--> `manual(x*factor)`

### ZoomControlsUI
- **Fields**:
  - `#pg-fit` pressed state
  - `#pg-zv` label
  - `#pg-board` `is-fit` class
- **Validation Rules**:
  - UI must reflect `BoardZoomState` after render and after control actions.
