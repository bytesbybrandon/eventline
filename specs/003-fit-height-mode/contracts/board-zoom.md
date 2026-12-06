# Contract: Board Zoom Modes

## Modes
- `manual` (default on mount): scale 1, badge `100%`.
- `fit-width`: SVG fits board width; badge `Fit width NN%`; key `0` / Fit width button.
- `fit-height`: SVG fits board height; badge `Fit height NN%`; key `9` / Fit height button.

## Rules
- Modes mutually exclusive.
- Manual controls switch to manual.
- Active fit mode recomputes on resize.
- No contain/both-axes mode.
