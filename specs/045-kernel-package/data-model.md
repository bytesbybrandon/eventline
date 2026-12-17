# Data Model: kernel-package

Signatures are in [contracts/kernel-api.md](./contracts/kernel-api.md); this file holds the shapes and their rules.

## Element (given by the host)

| Field | Type | Rule |
|---|---|---|
| `kind` | one of `KINDS` | required |
| `name` | string | required; an unnamed policy's trigger label |
| `id` | string in the id form | optional |
| `context` | string | optional; used in messages only |
| `line` | number | required; used in messages and suggestion ties |

Key: `<kind>:#<id>` with an id, else `<kind>:<name>`.
One entry per element; the host merges blocks of one element first.

## Extension definition (frozen)

| Field | Required | Rule |
|---|---|---|
| `namespace` | yes | id form; not `eventline`, not `kernel` |
| `version` | yes | `major.minor.patch[-pre]` |
| `requires` | no | `{ namespace: range }`, ranges per research R3 |
| `annotations` | no | `{ name: { on?, parse } }`; name `[A-Za-z_][\w-]*`; `on` kinds from `KINDS`, absent means all |
| `block`, `sidecar` | no | `{ parse }` |
| `rules` | no | list of rule; ids unique |
| `profiles` | no | `{ name: profile }`; name in the id form |

## Host definition

As an extension definition, except: `namespace` any id form but `kernel` (eventline passes `eventline`); rules may have tier `invariant`; a rule's `check` is optional.

## Rule

| Field | Required | Rule |
|---|---|---|
| `id` | yes | id form |
| `tier` | yes | `core` or `extension`; `invariant` only in the host |
| `severity` | yes | `error`, `warn`, `info` |
| `category`, `title`, `why`, `fix` | yes | non-empty strings |
| `check` | yes, optional in the host | `(view) => [finding fields]` |
| `profile` | no | a bare name of a profile in its namespace, or `core` |

Always-on: no `profile`, or `profile: 'core'`.

## Profile

| Field | Required | Rule |
|---|---|---|
| `includes` | no | list of `namespace:name`, own or required namespaces, loaded |
| `severity` | no | `{ 'namespace.rule': level }`, own or required namespaces, existing rules, never an invariant |
| `demote` | no | only `info` |

## Registry

`{ host, extensions, get(namespace), readable(namespace), rules(), profiles() }`; `extensions` in load order; `readable(ns)` is `ns` plus everything it requires, transitively, host included.

## Entry (from `runCarrier`)

- Element fact: `{ element: key, name, value, source }`.
- Statement: any other plain object with `source`; `kind`, when written, is a bare name.
- `source`: `{ file, line, endLine }` in the file's own numbering.

## Overlay

`{ namespace, elements: { key: { name: value } }, statements: [entry] }`, plain data; built only by `buildOverlay`, never written onto the model.
`sources`: `{ key: { name: source } }`, beside the overlay.

## View

`{ namespace, model, overlay(ns) }`; `model` and overlays are read-only Proxies; `overlay(ns)` outside `readable` throws.

## Finding

| Field | Required | Rule |
|---|---|---|
| `severity` | yes | `SEVERITIES` |
| `rule` | yes | rule id |
| `namespace` | yes | `kernel` for the kernel's own; the extension's for its parse reports and rules |
| `tier` | yes | `TIERS` |
| `message` | yes | string |
| `line`, `endLine`, `subject`, `source` | no | as given |
| `category` | from `runRules` | the rule's |

Kernel findings: namespace `kernel`, tier `invariant`, severity `error`, rule ids in spec FR-012a.
Extension parse reports: the extension's namespace, tier `invariant`, severity `error`, rule `parse`.

## Source map

Ranges `{ origin, line, count, file, fileLine }`; `locate(origin, line, endLine)` finds the range holding `line` (binary search over ranges sorted by `line` per origin) and maps both ends.

## Resolved profiles

`{ names, active(namespace, rule), severity(namespace, rule) }`; `names` in apply order, each profile once, includes transitively first.

## State

No state persists: every function takes its inputs and returns new data; the registry is immutable once built.
