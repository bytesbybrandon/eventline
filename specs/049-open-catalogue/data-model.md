# Data model: open rule catalogue with tiers and namespaces, and composable profiles

## Catalogue entry (`RULES`)

`{ id, namespace: 'eventline', tier: 'core', profile, severity, category, title, why, fix, slicerm?, example? }`.
`slicerm` appears only on `event-contract-mismatch`, `slice-multiple-views` and `automation-reads-event`, derived from `PROFILE_DEFS.slicerm.severity`, deprecated in favour of the profile.

## Profile definition (`PROFILE_DEFS`, the host's `profiles`)

| Name | Definition |
|---|---|
| `eventline:core` | `{}` |
| `eventline:eventmodeling` | `{}` |
| `eventline:slicerm` | `{ includes: ['eventline:eventmodeling'], severity: { 'eventline.event-contract-mismatch': 'warn', 'eventline.slice-multiple-views': 'warn', 'eventline.automation-reads-event': 'warn' } }` |
| `eventline:workshop` | `{ includes: ['eventline:eventmodeling'], demote: 'info' }` |

Which rules a profile turns on stays each rule's `profile`.

## Resolved profiles (kernel)

`{ names, active(ns, rule), severity(ns, rule) }`, frozen; `names` in apply order, includes first.

## Findings

| Kind | Fields |
|---|---|
| eventline rule | today's fields + `namespace: 'eventline'`, `tier: 'core'` |
| extension rule | `severity, rule, category, profile, message, line, endLine, subject, slice, namespace, tier`, `accepted?`; no `docs` |
| kernel or extension parse | today's fields (`severity, rule, namespace, tier, message, line, endLine, subject`), `source` only for sidecar and `fact-twice` |
| `rule-failed` | `severity: 'error', rule: 'rule-failed', namespace: 'kernel', tier: 'invariant', message: 'Rule <ns>.<rule> failed: <message>', line: null, endLine: null, subject: null, category: null, cause` |

`validate` adds `source` to every finding as today.

## `@accept` reference

`acceptRule(text)` gives `{ namespace, rule }` (`rule` and `eventline.rule` mean eventline) or `null`.
