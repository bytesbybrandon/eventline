# Use Cases: archline

Ordered by importance to the primary persona's top goal. Each is small enough to demo.

## UC-1: Start from baseline architecture

- Actor: Brandon
- Preconditions: User opens archline with no prior model.
- Main flow: 1) Open app. 2) See single-server baseline diagram (client -> api/server -> db) and empty/applied event timeline. 3) Snap is available (default per eventline convention).
- Failure flow: Model fails to load/parse -> show error state and keep baseline recoverable.
- Value: Immediate starting point; no blank-canvas setup.

## UC-2: Apply requirement event to mutate architecture

- Actor: Brandon
- Preconditions: Baseline or loaded model exists.
- Main flow: 1) Pick requirement event (e.g. `architecture-users-grown`). 2) Enter params. 3) Apply. 4) Diagram updates deterministically; event appears in timeline. 5) Replay produces same result.
- Failure flow: Invalid params -> event rejected with inline message; diagram unchanged.
- Value: Architecture evolves from explicit requirements.

## UC-3: Import eventline model and generate arch draft

- Actor: Brandon
- Preconditions: Valid eventline `.dsl` model available.
- Main flow: 1) Import/paste/load eventline model. 2) Archline maps actors/boundaries/commands/readmodels/policies to draft arch nodes/edges. 3) User sees draft diagram with trace links to eventline entities.
- Failure flow: Invalid DSL -> parser/validation errors shown; no partial corrupt state applied.
- Value: Fast first architecture draft from existing event model.

## UC-4: Trace architecture back to event model

- Actor: Brandon
- Preconditions: Arch draft generated from or linked to eventline model.
- Main flow: 1) Select arch node/group. 2) See linked eventline entities (boundary/command/event/readmodel/policy). 3) Select eventline entity to highlight related arch nodes.
- Failure flow: Unmapped node -> shown as "manual/no source link" without breaking view.
- Value: Two-way reasoning; diagram decisions stay explainable.

## UC-5: Share/reload model without hosted storage

- Actor: Alex
- Preconditions: Model exists in browser.
- Main flow: 1) Save locally. 2) Copy share link/export file. 3) Open link/import in another browser session. 4) Model (eventline+arch+applied requirement events) restores.
- Failure flow: Link too large/invalid -> clear error and fallback to file export/import.
- Value: Collaboration/review by link, no backend.
