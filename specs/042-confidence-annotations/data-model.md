# Data Model: confidence-annotations

No parsed-model entities change.
The rules read what the parser already keeps:

- Statements with `annotations` and `line`: commands (`model.commands`), boundaries (`model.boundaries`), read models (`model.views`), policies (`model.policies`, named through `policyWho`) and event declarations (`model.declarations`).
- Recordings `{ event, fields, payload, annotations? }` in `Model.recordings(cmd)` (branches and the `always` edge, each with its `line`) and in `policy.rules[].emits` (with the rule's `line`).
- A `confidence` annotation value is one of: `true` (bare), a string (angle brackets), an object of keys with positional values under `_` (parentheses), or a list of those (written more than once).

Valid values: an object whose `level` is exactly `high`, `medium` or `low`, with optional `reason` and `asOf`, and no other key or positional value.

Findings gain two rule ids, both `warn`, profile `core`, category `structure`:

| Rule | Reported on | Line |
|---|---|---|
| `confidence-placement` | `@confidence` on a command, boundary, read model, policy or event declaration | the statement's line |
| `confidence-level` | a recording's `@confidence` with one or more problems | the branch's, `always` edge's or policy rule's line |

Their messages are fixed by FR-006a of [spec.md](./spec.md); each annotation gets at most one finding.
