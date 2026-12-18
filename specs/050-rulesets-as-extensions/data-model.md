# Data Model: rule sets as extensions, and deprecation notes

## Host definition (`lib/rules/host.js`, `HOST`)

| Field | Value |
|---|---|
| `namespace` | `'eventline'` |
| `rules` | every catalogue entry as `{ id, severity, category, title, why, fix, profile, tier: 'core' }`, in catalogue order; `hotspot-open` and `rejection-uncovered` also carry `check` |
| `profiles` | `PROFILE_DEFS` |
| `version` | absent; `host()` in `lib/rules/extensions.js` adds `package.json`'s, and the conformance fixture adds a literal |

Validation is the kernel's `defineHost`, run by `createRegistry`.

## Rule set

| Set | Members | Check on | Reports, in order |
|---|---|---|---|
| eventmodeling | every rule with `profile: 'eventmodeling'`, `deprecated-construct` included | `hotspot-open` | `hotspotOpen`, then `eventmodelingIssues` (today's order), then `deprecatedConstructs` |
| slicerm | every rule with `profile: 'slicerm'` | `rejection-uncovered` | `slicermIssues` (today's order) |

A set check returns `[{ severity, rule, message, line, subject? }]`.
`line` is a number or `''`, as today.
Only rules of the set appear.
Kernel rule: a check reports only rules of its own rule's profile, and otherwise gives `rule-failed`, cause `profile-outside`.

## Set results (`runSets` and `run().sets`)

`{ found: [set findings], failed: [rule-failed findings] }`.
On the kernel path `failed` is empty, because the kernel's `rule-failed` already sits in `run().findings`.

## Deprecated construct (`lib/rules/deprecations.js`, `DEPRECATED`)

| `construct` | `uses(model)` gives | line |
|---|---|---|
| `system slo` | `[model.system]` when `model.system.slo.length`, else `[]` | `system.line` |
| `system region` | `[model.system]` when `model.system.regions.length` | `system.line` |
| `system data-classification` | `[model.system]` when `model.system.dataClassification.length` | `system.line` |
| `@trigger(type=ui)` | each command and read model, once, with a trigger whose `type === 'ui'` | its `line` |
| `@trigger(route)` | each command and read model, once, with a trigger whose `route` is set | its `line` |

- `replacement` is `null` for all five in this issue.
- A later PR sets it to the published extension's name, and adds the migration notes in the same PR.
- The order is commands first, then read models, each in model order.
- With no system block, the system entries give nothing.

## `deprecated-construct` finding

After `enrich`, it is an eventline finding with:
- `severity: 'info'`, before profiles apply;
- `rule: 'deprecated-construct'`, `category: 'hints'`, `profile: 'eventmodeling'`;
- `message: '<construct> moves to <replacement>; see the migration notes. It is removed in 2.0'`;
- `line`, and `docs`;
- `namespace: 'eventline'`, `tier: 'core'`.

Its subject depends on what uses the construct:
- the system block: `subject: { kind: 'system', name, line, endLine: line }`, `endLine: line`, `slice: null`;
- a command or read model: `subject`, `endLine` and `slice` come from the statement, as for any finding.

## State

`DEPRECATED[i].replacement` moves from `null` to a name once, in a later PR, and never back.
