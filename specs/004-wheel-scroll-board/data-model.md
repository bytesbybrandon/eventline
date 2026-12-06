# Data Model

## WheelGestureState
- `axis`: `'x' | 'y' | null`
- `lastTs`: number

## BoardOverflow
- `canX`: boolean (`scrollWidth > clientWidth + 1`)
- `canY`: boolean (`scrollHeight > clientHeight + 1`)

Validation: only consume event when focused and resolved axis overflows/can move.
