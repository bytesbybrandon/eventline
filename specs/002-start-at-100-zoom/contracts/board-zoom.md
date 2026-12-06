# Contract: Board Zoom Default

## Surface
Shared playground board (`site/playground.js`) used by site and app.

## Contract

- On mount/initial render, board zoom state is `mode="manual"`, `scale=1`.
- Initial zoom badge text is `100%`.
- Initial board is not in fit mode (`is-fit` absent; Fit control not pressed).
- Fit control and `0` key switch to fit mode.
- Zoom in/out controls and Ctrl/Cmd+wheel switch/operate manual zoom as before.
- Redraws do not force-reset an existing board's current mode/scale.
