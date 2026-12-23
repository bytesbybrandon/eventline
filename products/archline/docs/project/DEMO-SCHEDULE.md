# Demo Schedule: archline

Agreed before code exists. Each milestone is a pivot check: continue, adjust scope, pivot direction, stop. Demos are clickable or visible, never code review.

## M0: mock (pre-code)

- Demo: Clickable lavish/static mock showing (a) single-server baseline, (b) requirement-event panel with 5 events, (c) before/after arch diagram after applying `architecture-users-grown`, and (d) imported eventline model panel linked to arch nodes.
- Evidence: Owner can point to one eventline command/boundary and see the matching arch node; owner can see one requirement event mutate diagram; flow feels quick (no C4 jargon required).
- Pivot options: continue; adjust scope; pivot direction; stop.

## M1: first real slice

- Demo: Working browser app on demo data. Loads baseline, applies 5 deterministic requirement events with params, supports drag + auto-layout + snap on/off, and imports `twitter-pure.dsl` to generate/trace an arch draft.
- Evidence: Same event+params replay gives same diagram; 5 events mutate state visibly; generated draft contains >=1 node per major eventline boundary/actor group and links are clickable.
- Pivot options: continue; adjust scope; pivot direction; stop.

## M2: launch slice

- Demo: Full Must loop: import eventline model, apply/replay requirement events, edit/move nodes, save/load local, share via link/export/import, reopen shared model.
- Evidence: 3 example eventline models import; share link round-trips without hosted storage; no manual node re-modeling required for baseline draft.
- Pivot options: continue to phase 7 and 8; adjust scope; stop.

Milestones map to gates: M0 needs the phase 3 gate. Each later milestone needs phase 4, 5, and 6 gates for its slices.

## M3: polish / insight

- Demo: Apply events and see per-step why/changes + metrics/goals chips. Toggle EDA on/off (single store node swaps database<->event-store, projection/trigger edges remap). Layout/trace/share still work.
- Evidence: Timeline shows summary+delta per event; metrics/goals update; EDA toggle changes structure (not only label) with no duplicate store node.
- Pivot options: continue to phase 7 and 8; adjust scope; stop.
