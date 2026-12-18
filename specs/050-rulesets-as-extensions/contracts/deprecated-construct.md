# Contract: `deprecated-construct`

| Field | Value |
|---|---|
| id | `deprecated-construct` |
| namespace, tier | `eventline`, `core` |
| profile, severity, category | `eventmodeling`, `info`, `hints` |

- It reports a construct only when its `DEPRECATED` entry names a replacement; in this release none does, so it reports nothing.
- Message: `<construct> moves to <replacement>; see the migration notes. It is removed in 2.0`, where `<construct>` is one of `system slo`, `system region`, `system data-classification`, `@trigger(type=ui)`, `@trigger(route)`.
- `subject`: the system block (`{ kind: 'system', name, line, endLine }`) or the command or read model.
- Under `core` it never reports; under `workshop` it reports at `info`, and under `slicerm` like `eventmodeling`.
- Each construct keeps parsing and every effect it has until 2.0.
