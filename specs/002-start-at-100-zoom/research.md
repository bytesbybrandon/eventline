# Research: Start diagrams at 100% zoom

## Decision 1: Default zoom mode
- **Decision**: Initialize board zoom as manual scale `1` (100%), not `fit`.
- **Rationale**: Matches issue #73 and keeps large diagrams readable without extra action.
- **Alternatives considered**: Keep fit default (rejected: reported unreadable). Auto-choose fit only for small diagrams (rejected: inconsistent/default ambiguity; spec chose consistent 100%).

## Decision 2: Scope of "new view"
- **Decision**: Apply default only to initial mounted board state; do not reset mode on redraws.
- **Rationale**: Preserves user intent when editing/refreshing; avoids jarring resets.
- **Alternatives considered**: Reset to 100% on every draw (rejected: destroys user-selected fit/zoom).

## Decision 3: Markup alignment
- **Decision**: Update initial static markup (`pg__board is-fit`, Fit button pressed, zoom label "Fit") to 100%/manual initial state.
- **Rationale**: Prevents UI flash/mismatch before JS runs and keeps accessibility state accurate.
- **Alternatives considered**: JS-only change (rejected: initial markup would briefly contradict behavior).

## Decision 4: Verification
- **Decision**: Add/adjust site tests for initial zoom label/state and existing fit behavior.
- **Rationale**: Prevent regression in shared playground/app surface.
- **Alternatives considered**: Manual-only check (rejected: no regression guard).
