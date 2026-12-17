# Data Model: namespaced annotations

## Namespaced annotation

`{ namespace, name, raw, line }`, in written order, on the element's `namespaced` list.

| Field | Type | Meaning |
|---|---|---|
| `namespace` | string, id form | the extension's namespace, never `eventline` |
| `name` | string, name form | the annotation name inside the namespace |
| `raw` | string or `null` | the text between the parentheses as written, comments and spacing kept; `null` for a bare `@ns.name` |
| `line` | integer | the line of the `@` |

Where it appears in `parse -f json`:

| Element | Field |
|---|---|
| Command (per block) | `commands[].namespaced` |
| Read model | `views[].namespaced` |
| Boundary | `boundaries[].namespaced` |
| Policy | `policies[].namespaced` |
| Event declaration | `events[].declared.namespaced` |
| Actor, service | `actors[].namespaced`, `services[].namespaced` |
| Context | `contexts[].namespaced` |
| Worker | `workers[].namespaced` |

The key is absent when the element has no namespaced annotation.

## Known list

`ANNOTATIONS`: frozen array of names, alphabetical, exported from `lib/keywords.js` and the pure entry.

## Host definition (Node-side)

```js
{
  namespace: 'eventline',
  version: '<package.json version>',
  rules: [{ id, severity, category, title, why, fix, profile, tier: profile === 'core' ? 'core' : 'extension' }],
  profiles: { core: {}, workshop: { includes: ['eventline:eventmodeling'] }, eventmodeling: {}, slicerm: { includes: ['eventline:eventmodeling'] } },
}
```

## Element (for the kernel index)

`{ kind, name, id?, context?, line }`, one per element as `lib/rules/ids.js` identifies it; kinds `command`, `view`, `boundary`, `policy`, `event`, `actor`, `service`, `context`, `worker`; a policy's name is `p.name` or `Model.policyLabel(p)`.

## Findings

| Rule | Shape |
|---|---|
| `unknown-annotation`, `unchecked-namespace` | today's eventline finding, from the catalogue |
| kernel and extension findings | `{ severity, rule, namespace, tier, message, line, endLine, subject }`; no `category`, `profile`, `slice`, `docs` or `accepted` |
