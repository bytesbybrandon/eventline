# Event Model: archline

Events follow `architecture-<what>-<verb>`, past tense, one concept per segment.
Each command is a slice in `src/domain/commands/` (ADR-0014), and every command but `ImportDraft` and `UpdateModel` is an edit of the `.arch` text.

## Timeline

| Step | Screen or trigger | Command | Event | View |
|------|-------------------|---------|-------|------|
| 1 | App load (no model) | (none: initial state) | (none) | Baseline diagram for the default style |
| 2 | Import eventline model | ImportDraft | `architecture-draft-imported` | Draft diagram and source refs; positions, timeline and deployment lines reset |
| 3 | Update the imported model | UpdateModel | `architecture-model-updated` (nothing when identical) | Same choices on the new model |
| 4 | Edit the .arch text | EditArch | `architecture-text-edited` | Choices from the text |
| 5 | Communication toggle | ChangeStyle | `architecture-style-changed` | Re-projected for the mode |
| 6 | Persistence toggle | ChangePersistence | `architecture-persistence-changed` | Re-projected for the store |
| 7 | Topology toggle | ChangeTopology | `architecture-topology-changed` | Monolith, microservices or serverless |
| 8 | Group services | GroupServices | `architecture-services-grouped` | Shared store (`group`) or deployable unit (`unit`) |
| 9 | Ungroup services | UngroupServices | `architecture-services-ungrouped` | Services apart again; the unit's lines removed |
| 10 | Fix an instance count | ScaleService | `architecture-service-scaled` | Service shows ×n |
| 11 | Back to following traffic | ResetServiceScale | `architecture-service-scale-reset` | Service scales with traffic |
| 12 | Choose containers or functions | SetRuntime | `architecture-runtime-set` | `run` line |
| 13 | Place read models in a store | SetStore | `architecture-store-set` | `store` line |
| 14 | Remove a read store | RemoveStore | `architecture-store-removed` | `store` line removed |
| 15 | Set up a primary store | SetPrimary | `architecture-primary-set` | `primary` line |
| 16 | Cache a read model | SetCache | `architecture-cache-set` | `cache` line |
| 17 | Put a read model behind the CDN | SetCdn | `architecture-cdn-set` | `cdn` line |
| 18 | Choose tenancy | SetTenancy | `architecture-tenancy-set` | `tenancy` line |
| 19 | Set the default load | SetDefaultLoad | `architecture-default-load-set` | `default` line |
| 20 | Profile an operation | SetOperation | `architecture-operation-set` | `C:`, `Q:` or `S:` line |
| 21 | Set an availability target | SetTarget | `architecture-target-set` | `target` line |
| 22 | Set zones | SetZones | `architecture-zones-set` | `zones` line |
| 23 | Set a response time | SetResponseTime | `architecture-responsetime-set` | Response time on the `default` line |
| 24 | Decide failure handling | SetFailure | `architecture-failure-set` | Failure options on a `C:` or `Q:` line |
| 25 | Add a dead-letter queue | SetDeadLetter | `architecture-deadletter-set` | `dead-letter` line |
| 26 | Choreograph or orchestrate a workflow | SetWorkflow | `architecture-workflow-set` | `workflow` line |
| 27 | Name a compensation | SetUndo | `architecture-undo-set` | `undo` line |
| 28 | Select node or entity | (view only) | (none) | Highlighted linked nodes and entities |
| 29 | Share, export or save | (view only) | (none) | Facts-only document in a link, file or storage |

Refusal codes per command are listed in [specs/009-dyad-engine/spec.md](../../specs/009-dyad-engine/spec.md), Appendix A.

External systems: browser localStorage, clipboard and file download, eventline DSL input (file, text or link).

## Slices

| ID | Type | Slice | Backlog | MoSCoW | Milestone |
|----|------|-------|---------|--------|-----------|
| S1 | state change | Baseline load/reset | B1 | Must | M1 |
| S2 | state change | Edit the `.arch` text and its panels (replaced recording requirements, ADR-0016) | B2 | Must | M1 |
| S3 | translation | Import or update an eventline model | B3 | Must | M1 |
| S4 | state view | Trace arch <-> eventline entities | B4 | Must | M1 |
| S5 | state change | Persist/share/export/import model | B5 | Must | M2 |
| S6 | state view | Drag/auto-layout/snap controls | B6 | Should | M2 |
| S7 | state change | Style axes, groupings, scaling, data, operations and flow | B7 | Must | M2 |
| S8 | state view | Insight/polish (metrics, goals, why hints) | B13 | Should | M3 |

Types: state change, state view, translation, automation.
