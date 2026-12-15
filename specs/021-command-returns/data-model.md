# Data Model: command responses

## Command (`model.commands[]`, `parse -f json` `commands[]`)

| Field | Type | Present | Meaning |
|---|---|---|---|
| `returns` | list of alternatives | only when `@returns` is written | the declared response, in written order |
| `annotations` | object | always | no longer holds a `returns` entry on a command |

Alternative:

| Form | Value | Example |
|---|---|---|
| event | `{ event }` | `{ event: 'swiped-right' }` |
| shape | `{ shape, fields, event }` | `{ shape: 'Match', fields: ['swiperId', 'targetId'], event: 'pair-matched' }` |

`returns` on a read model, policy or boundary is not parsed and stays in that item's `annotations`.

## Annotation value (internal)

Each `@name(...)` value gains a non-enumerable `raw`: the text between the parentheses as written.
It is never output.

## Response of a branch (derived by `responseOf`, never output by the CLI)

| Branch | Result |
|---|---|
| refuses with `reject CODE` | `{ reject: 'CODE' }` |
| records an alternative's event | `{ alternative, emission }` for the first alternative in written order; `emission` is the branch's first own recording of the event, else its `always` recording |
| records none | `null` |

## Validation rules (core profile)

| Rule | Severity | Category | Where | Once per | Message names |
|---|---|---|---|---|---|
| `unknown-return` | error | references | command line | alternative whose event the line's non-refusing branches and, if any, its `always` edge do not record | the event and the events the line records |
| `unsourced-return-field` | warn | fields | command line | shape and field missing from the building recording on any branch that returns the shape | the field, the shape, the event and the first lacking branch's guard |

A field is carried by an emission when its `fields` hold the name, plain or computed; an emission with no field list carries its event declaration's fields, or none.

## Parse errors (on the command's line)

No alternative; an empty alternative; `,` between alternatives; `k=v`; a quoted name; a shape with no `from event`; a shape with no fields; a field that is not a plain name; a repeated field; an alternative that is neither a name nor a shape; a second `@returns`.

## Board

Command note, after `translates`, `checks`, `rejects` and `append` notes: `returns ` plus `Model.returnsText`, clipped to 40 characters.
One note per line that states `@returns`, in source order, repeats dropped.

## Listings

`triggers` and `commands`: a last column `returns` only when some command has `returns`; a command row holds `Model.returnsText(cmd)` unclipped; other rows hold `''`.
