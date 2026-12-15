# Data Model: read-your-own-writes with positions

## Command (`model.commands[]`, `parse -f json` `commands[]`)

| Field | Type | Present | Meaning |
|---|---|---|---|
| `position` | `true` | only when `@position` is written | the command returns the store's position after its write |
| `annotations` | object | always | no longer holds a `position` entry on a command |

## Read model (`model.views[]`, `parse -f json` `views[]`)

| Field | Type | Present | Meaning |
|---|---|---|---|
| `awaits` | list of command names | only when `@awaits` is written | a query may carry a position from one of these commands and waits for it |
| `annotations` | object | always | no longer holds an `awaits` entry on a read model |

`@position` on a read model, policy or boundary and `@awaits` on a command, policy or boundary are not parsed and stay in `annotations`.

## Derived (never output by the CLI)

| Helper | Answer |
|---|---|
| `Model.recordedEvents(cmd)` | events of non-refusing branches, plus `always` events when some branch does not refuse |
| `Model.returnsPosition(cmd)` | `cmd.position` and `recordedEvents(cmd)` not empty |
| `Model.responseText(cmd, alternatives)` | `Match \| swiped-right + position`, `position`, the alternatives alone, or `''` |
| `Model.showsReturns(model)` | some command has `returns` or `position` |

## Response of a branch (`responseOf`)

| Branch | Without `@position` | With `@position` |
|---|---|---|
| refuses | `{ reject }` | `{ reject }` |
| records an alternative | `{ alternative, emission }` | `{ alternative, emission, position: true }` |
| records, but no alternative | `null` | `{ position: true }` |
| does not refuse, records nothing (no `always`) | `null` | `null` |

## Validation rules (core profile)

| Rule | Severity | Category | Where | Once per | Message names |
|---|---|---|---|---|---|
| `unknown-await` | error | references | read model line | name with no command, or whose lines return no position | the name and why |
| `unrelated-await` | warn | references | read model line | name whose lines' recorded events the read model folds none of | the name, the read model and its source events |

## Parse errors

On the command's line: `@position` with parentheses; a second `@position`.
On the read model's line: bare or empty `@awaits`; an empty name; a quoted name; `k=v`; a name that is not a plain name; a repeated name; a second `@awaits`.

## Board

Command note: `returns ` plus `Model.responseText(cmd, clip(returnsText, 40))`, one per line, repeats dropped, after the `append` notes.
Read model note, last: `awaits ` plus the names joined with `, `, clipped to 40.

## Listings

`commands` and `triggers`: a `returns` column when `Model.showsReturns`; a command row holds `Model.responseText(cmd)`, other rows `''`.
`triggers`: a last `awaits` column when some read model has `awaits`; a read model row holds its names joined with `, `, other rows `''`.
