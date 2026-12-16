# Event Model: archline

Events follow `entity[-qualifier]-verb`, past tense, one concept per segment.

## Timeline

| Step | Screen or trigger | Command | Event | View |
|------|-------------------|---------|-------|------|
| 1 | App load (no model) | (none: initial state) | (none) | Baseline diagram (client->api->store) |
| 2 | Event panel submit | RecordRequirement | `architecture-users-grown` | Updated diagram + timeline |
| 3 | Event panel submit | RecordRequirement | `architecture-latency-increased` | Updated diagram + timeline |
| 4 | Event panel submit | RecordRequirement | `architecture-faulttolerance-required` | Updated diagram + timeline |
| 5 | Event panel submit | RecordRequirement | `architecture-availabilitytarget-set` | Updated diagram + timeline |
| 6 | Event panel submit | RecordRequirement | `architecture-trafficburst-detected` | Updated diagram + timeline |
| 7 | Import eventline DSL | ImportDraft | `architecture-draft-imported` | Draft arch diagram + source refs |
| 7b | EDA toggle | ChangeStyle | `architecture-style-changed` | Same facts re-projected for the mode |
| 8 | Select node/entity | InspectTrace | `architecture-trace-viewed` | Highlighted linked nodes/entities |
| 9 | Share/export/save | PersistModel | `architecture-model-saved` | Share link/file/localStorage confirmation |

External systems: browser localStorage, clipboard/file download, eventline DSL input (file/text/link).

## Slices

| ID | Type | Slice | Backlog | MoSCoW | Milestone |
|----|------|-------|---------|--------|-----------|
| S1 | state change | Baseline load/reset | B1 | Must | M1 |
| S2 | state change | Apply requirement events + replay | B2 | Must | M1 |
| S3 | translation | Import eventline DSL to arch draft | B3 | Must | M1 |
| S4 | state view | Trace arch <-> eventline entities | B4 | Must | M1 |
| S5 | state change | Persist/share/export/import model | B5 | Must | M2 |
| S6 | state view | Drag/auto-layout/snap controls | B6 | Should | M2 |
| S7 | state view | Insight/polish (metrics, goals, why hints, EDA toggle clarity) | B13 | Should | M3 |

Types: state change, state view, translation, automation.
