# Data Model: Fix the engine correctness findings

## Draft (translation output, in memory and in saved documents)

| Field | Change |
|---|---|
| `nodes` | issuers (actors, services) with `commands` (unique); workers and automations with `policy` facts; read models with `context` and `sources` |
| `edges` | only model-stated issuer to API command arrows (`@api`), each label listing unique commands; no `invoke`, `call`, `trigger` or `project` edges |
| `policies` | new: `{ key, name, context, trigger, schedule, calls: [command], records: [event], reads: [read model] }` |
| `readModels` | new: `{ key, name, context, sources: [event] }` |
| `commandReads` | new: `{ command, reads: [read model] }` |
| `services` | unchanged (microservice candidates per context or boundary) |

The draft is part of saved documents, so the format becomes version 6 (ADR-0008).

## View node roles added

| Role | Kind | Meaning |
|---|---|---|
| `automation` | `automation` | a workerless policy |
| `burst-consumer` | `worker` | one per store, writes queued writes; trace refs name the services it writes for |

## Groups

`kind: 'unit'` with `members` (service ids), around services deployed together.
