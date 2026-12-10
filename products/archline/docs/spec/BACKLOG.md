# Backlog: archline

One line per item, grouped by MoSCoW. Order within a group is priority. The Must group is the MVP cut line, frozen at the phase 3 gate. Could and Won't are deferred, never dropped.

## Must

- B1: Baseline arch state + load/reset. R1. Core start point.
- B2: Deterministic reducer + requirement-event timeline/replay + MVP event rules. R2. Core mechanic.
- B3: Eventline DSL import -> arch draft with source refs. R3. Connectivity.
- B4: Two-way trace UI (arch node <-> eventline entity). R4. Explainability.
- B5: localStorage + hash share + file export/import. R5. No-hosted collab.

## Should

- B6: Drag nodes, auto-layout, snap toggle. R6. Usability.
- B7: Add `architecture-data-volume-grown` and `architecture-integration-added` rules. R8. Coverage.

## Could

- B8: SVG/PNG export. R9. Sharing artifact.
- B9: More NFR requirement events (security/observability/durability). NFR. Future e2e.

## Won't (this iteration)

- B10: AI suggestions/BYOK/webllm. R10. No AI in MVP.
- B11: Realtime multi-user sync/hosted backend/auth. Out of scope. No hosted storage.
- B12: Full C4 conformance mode. Out of scope. Keep quick feel.

- B13: Insight/polish panel (metrics, goal chips, per-event why/changes, EDA toggle clarity). R6. Explainability/usability.
