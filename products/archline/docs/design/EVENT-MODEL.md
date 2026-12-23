# Event Model: archline

Events follow `entity[-qualifier]-verb`, past tense, one concept per segment.

## Timeline

| Step | Screen or trigger | Command | Event | View |
|------|-------------------|---------|-------|------|
| 1 | App load (no model) | (none: initial state) | (none) | Baseline diagram for the default style |
| 2 | Requirement submit | RecordRequirement | `architecture-users-grown` | Updated diagram + timeline |
| 3 | Requirement submit | RecordRequirement | `architecture-latency-increased` | Updated diagram + timeline |
| 4 | Requirement submit | RecordRequirement | `architecture-faulttolerance-required` | Updated diagram + timeline |
| 5 | Requirement submit | RecordRequirement | `architecture-availabilitytarget-set` | Updated diagram + timeline |
| 6 | Requirement submit | RecordRequirement | `architecture-trafficburst-detected` | Updated diagram + timeline |
| 7 | Import eventline model | ImportDraft | `architecture-draft-imported` | Draft diagram + source refs; requirements, positions and deployment lines reset |
| 8 | Update the imported model | UpdateModel | `architecture-model-updated` (nothing when identical) | Same work on the new model |
| 9 | Communication toggle | ChangeStyle | `architecture-style-changed` | Re-projected for the mode |
| 10 | Persistence toggle | ChangePersistence | `architecture-persistence-changed` | Re-projected for the store |
| 11 | Topology toggle | ChangeTopology | `architecture-topology-changed` | Monolith or microservices |
| 12 | Group services | GroupServices | `architecture-services-grouped` | Shared store or deployable unit |
| 13 | Ungroup services | UngroupServices | `architecture-services-ungrouped` | Services apart again |
| 14 | Fix an instance count | ScaleService | `architecture-service-scaled` | Service shows ×n |
| 15 | Back to following traffic | ResetServiceScale | `architecture-service-scale-reset` | Service scales with traffic |
| 16 | Edit the .arch text | EditArch | `architecture-text-edited` | Choices from the text |
| 17 | Select node/entity | (view only) | (none) | Highlighted linked nodes/entities |
| 18 | Share/export/save | (view only) | (none) | Facts-only document in a link, file or storage |

Refusal codes per command are listed in [specs/001-dyad-engine/spec.md](../../specs/001-dyad-engine/spec.md), Appendix A.

External systems: browser localStorage, clipboard/file download, eventline DSL input (file/text/link).

## Slices

| ID | Type | Slice | Backlog | MoSCoW | Milestone |
|----|------|-------|---------|--------|-----------|
| S1 | state change | Baseline load/reset | B1 | Must | M1 |
| S2 | state change | Record requirement events | B2 | Must | M1 |
| S3 | translation | Import or update an eventline model | B3 | Must | M1 |
| S4 | state view | Trace arch <-> eventline entities | B4 | Must | M1 |
| S5 | state change | Persist/share/export/import model | B5 | Must | M2 |
| S6 | state view | Drag/auto-layout/snap controls | B6 | Should | M2 |
| S7 | state change | Style axes, groupings, scaling and .arch text | B7 | Must | M2 |
| S8 | state view | Insight/polish (metrics, goals, why hints) | B13 | Should | M3 |

Types: state change, state view, translation, automation.
