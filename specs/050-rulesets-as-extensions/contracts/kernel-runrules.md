# Contract: `runRules` in @productline/kernel 0.1.1

`runRules(registry, { model, overlays, profiles? })` returns findings, as in 0.1.0, with two changes.

## Skip

- With `profiles`, a rule whose `profiles.active(namespace, id)` is false is skipped, and its `check` is not called.
- Without `profiles`, every rule with a `check` runs, as in 0.1.0.

## `profile-outside`

- A check may report rules of its own namespace whose `profile` (absent meaning `core`) equals its own rule's.
- Any other report replaces that check's findings with one finding:

```text
{ severity: 'error', rule: 'rule-failed', namespace: 'kernel', tier: 'invariant',
  message: 'Rule <ns>.<rule> failed: Rule <ns>.<rule> reported <ns>.<other>, which is in profile <q>, not <p>',
  line: null, endLine: null, subject: null, category: null, cause: 'profile-outside' }
```

- Every other rule still runs.
- The conformance suite fails such an extension under its `rules` check.

## Read-only view

The view recognises a `Map` or `Set` from any realm, so the conformance suite's sandbox can read a host's maps.
