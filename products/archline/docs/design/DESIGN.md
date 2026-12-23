> **Superseded (2026-12-17).** This was the MVP design. The current structure is in [docs/architecture/README.md](../architecture/README.md) and ADR-0007 to ADR-0010 in [docs/adr/](../adr/README.md).

# Design: archline

## Module map

Per `docs/guardrails/ARCHITECTURE.md`.

- `domain/model`: ArchState, nodes/edges/groups, source refs, baseline. (S1,S2,S3)
- `domain/events`: RequirementEvent types/params/validation, event names. (S2)
- `domain/reducer`: pure `reduce` + replay + rule handlers per event. (S1,S2)
- `domain/mapping`: eventline model -> arch draft mapping rules. (S3,S4)
- `dsl/arch`: parse/serialize arch JSON/DSL. (S5)
- `dsl/eventline`: import adapter over `eventline-axi`. (S3)
- `app/store`: localStorage + hash/file share. (S5)
- `app/ui`: canvas/editor, event panel, trace panel, snap/drag/layout. (S1,S2,S4,S6)

## Data shapes

```ts
type ArchState = { version:1, nodes:Node[], edges:Edge[], groups:Group[], events:AppliedEvent[], sources:SourceModel[] }
type Node = { id:string, kind:string, label:string, sourceRefs:string[], meta?:Record<string,unknown> }
type Edge = { id:string, from:string, to:string, label?:string, kind?:string }
type RequirementEvent = { id:string, name:string, params:Record<string,unknown>, at:string }
type AppliedEvent = { event:RequirementEvent, diff?:string }
```
Canonical JSON (ADR-4). IDs stable UUID/local unique.

## Threat surface and authorization

| Slice | Surface | Rule |
|-------|---------|------|
| S1 | Local app load/reset | No auth; local-only state; reset only affects in-browser model. |
| S2 | User-supplied event params | Validate schema/ranges before reduce; invalid input rejected, state unchanged. |
| S3 | Imported eventline DSL/text | Treat as untrusted; parse via eventline-axi only; no eval; render escaped text. |
| S4 | Trace navigation/selection | Read-only view over in-memory model; no privileged action. |
| S5 | Hash link/file import/localStorage | Validate/size-limit payload; malformed payload rejected with error; no remote fetch. |
| S6 | Drag/layout interactions | UI-only position changes; no data mutation beyond layout metadata. |

## Observability per flow

| Flow | Log events | Metrics | Trace boundary |
|------|------------|---------|----------------|
| Baseline/load | `archline.baseline.created`, `archline.model.loaded`, `archline.error` | load ms, load success/fail count | UI action -> store parse -> render |
| Apply/replay event | `archline.event.validated`, `archline.event.applied`, `archline.event.rejected` | apply ms, replay determinism pass/fail | UI submit -> validate -> reducer -> render |
| Import eventline | `archline.import.started`, `archline.import.parsed`, `archline.import.mapped`, `archline.import.failed` | import ms, node/edge counts, error count | import input -> eventline-axi parse -> mapper -> render |
| Share/export/import | `archline.share.encoded`, `archline.share.decoded`, `archline.exported`, `archline.import.failed` | payload bytes, round-trip success/fail | serialize -> encode/hash/file -> decode -> validate -> render |

## Protocols

Frozen in phase 3: browser-local only. JSON canonical model; eventline `.dsl` import; URL hash compressed payload; file export/import. No backend API/WebSocket.

## Spikes

- Spike 1, mapping fidelity: Can eventline twitter/rate-limiter/payment-webhook produce useful arch draft with source refs? Time box 2 hours during P1. Answer: start with deterministic heuristic mapping (actor->client, boundary->service group, command->api/write path, readmodel->read model, policy->worker/automation, events->event store) and attach source refs; require manual drag/edit for unmapped gaps; validate with 3 example imports in P1 (kill criterion). Closed: yes.
