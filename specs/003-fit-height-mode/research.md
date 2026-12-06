# Research: Fit-height mode beside fit-width

## Decision 1: Mode model
- **Decision**: `zoom.mode` becomes `'manual' | 'fit-width' | 'fit-height'`; default stays `'manual'`.
- **Rationale**: Explicit mutually exclusive states; easy badge/aria logic.
- **Alternatives considered**: boolean + axis (rejected: ambiguous combinations).

## Decision 2: Fit-height sizing
- **Decision**: For fit-height, set SVG height to board client height (minus padding handled by CSS/layout) and width auto by aspect ratio; compute scale as `boardHeight / natural.h`.
- **Rationale**: Matches issue "scales diagram to board height".
- **Alternatives considered**: transform scale only (rejected: affects layout/scroll awkwardly).

## Decision 3: Badge format
- **Decision**: `Fit width NN%` / `Fit height NN%` in fit modes; `NN%` manual.
- **Rationale**: Spec clarification.
- **Alternatives considered**: icon-only (rejected: unclear).

## Decision 4: Shortcuts
- **Decision**: `0` => fit width (compat), `9` => fit height; only when board focused, no modifiers, not on node targets.
- **Rationale**: Spec clarification; avoids typing conflicts.
- **Alternatives considered**: `Shift+0` (rejected: less discoverable).

## Decision 5: Resize recompute
- **Decision**: Use `ResizeObserver` on board to call `applyZoom()` when active fit mode.
- **Rationale**: keeps percentage/scale accurate.
- **Alternatives considered**: window resize only (rejected: misses panel/layout changes).
