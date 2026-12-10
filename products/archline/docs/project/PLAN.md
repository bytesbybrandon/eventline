# Plan: archline (approved 2026-12-09)

## Goal

Build `archline`: architecture-diagram tool related to `eventline`.
Archline models architecture as a deterministic state machine.
Requirement events mutate architecture state.
Event model and architecture model stay connected both ways.

## Decisions (locked)

- New repo/tool: `archline` (scaffold at `C:\Users\brand\Desktop\Ideas\archline`).
- Reuse: depend on `eventline-axi` for DSL parse/validate/model primitives; copy small app-shell patterns only. No fork/copy of eventline core.
- Connectivity (2-way): generate arch draft from eventline model; trace links arch <-> eventline entities; re-import/re-apply when eventline model changes. Arch updates layer on top of eventline updates.
- MVP platform: web/browser first (same as eventline). No hosted storage, no auth, no realtime sync. Share by link/export/import. localStorage persistence. Snap on/off.
- AI: none in MVP. Deterministic rule engine only. Add AI seam/interface later (BYOK/webllm possible); no keys provided.
- Not C4-tethered; C4-ish allowed. Quick interview feel. Drag boxes or auto-generate. DSL first-class.
- Event naming: `{aggregate}(-fragment)*-{past-tense-verb}`.

## Core model

```text
ArchState (baseline single-server | loaded model)
  + RequirementEvent (name, params)
  -> reduce(state, event) => ArchState'
```

- `ArchState`: nodes, edges, groups, layout metadata, source links (`eventline` ids), applied events.
- Baseline: `client -> api-server -> database` (single server).
- Reducer pure/deterministic: same state+event+params => same result.

## MVP requirement events (deterministic, parametric)

| Event | Params | Effect |
|---|---|---|
| `architecture-users-grown` | `from_rps`, `to_rps` | add load balancer + app replicas |
| `architecture-latency-increased` | `p95_ms`, `read_heavy` | add cache; add read replica/CDN when read_heavy |
| `architecture-fault-tolerance-required` | `zones` | replicate app/db across zones, health checks/failover |
| `architecture-availability-target-set` | `nines` | redundancy/failover level by target |
| `architecture-traffic-burst-detected` | `multiplier`, `duration_min` | queue + autoscale workers/buffer |
| `architecture-data-volume-grown` | `total_gb`, `write_heavy` | partition/shard or read-write split |
| `architecture-integration-added` | `name`, `mode` | add external system + sync adapter or async queue boundary |

MVP ship set: first 5 required; 6-7 if cheap.

## Eventline <-> Arch mapping (draft)

- actor -> client/external actor node
- boundary/context -> service/group boundary
- command handler flow -> api/service node
- readmodel/projection -> read store/cache/view node
- policy/automation -> worker/queue flow
- event store/facts -> event store/db node
- every generated node keeps `sourceRefs[]` to eventline entity ids/names.

## Slices

1. **P0 Contract**: arch DSL/schema, reducer rules table, mapping table, tests spec.
2. **P1 Engine**: reducer + replay + baseline + parser/serializer + eventline import mapping; node tests.
3. **P2 UI**: diagram editor (drag+auto-layout), req-event panel/timeline/replay, snap on/off, localStorage.
4. **P3 Connectivity/share**: import eventline model, trace links both ways, hash link/export/import.
5. **P4 Package surface**: CLI/lib/docs/demo; AI provider interface stub only.

## Verification

- Unit tests: reducer determinism, each event rule, replay, invalid params.
- Mapping tests: twitter/rate-limiter/payment-webhook produce draft with trace refs.
- UI smoke: baseline loads, apply 5 events mutates diagram, share/import round-trip.
- Gate: `node scripts/gate-check.mjs <phase> --root ... --json` per lifecycle phase.

## Risks

- Mapping ambiguity (eventline concepts don't map 1:1 to infra). Mitigation: draft + manual drag/edit + source refs.
- DSL complexity creep. Mitigation: small arch DSL, JSON canonical internal model.
- Share-link size. Mitigation: compact encoded payload + file export fallback.

## Out of scope (MVP)

Realtime collab, hosted persistence, auth, AI provider/key handling, full C4 conformance, desktop/CLI/axi/reactive-skill packaging beyond seam.
