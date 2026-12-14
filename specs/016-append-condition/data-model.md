# Data Model: append conditions

## Command (`model.commands[]`, `parse -f json` `commands[]`)

Today's command, plus two keys present only when written:

| Field | Type | Meaning |
|---|---|---|
| `append` | `string[]` | the `@append` names as written, such as `['#pair', 'today']` |
| `conflict` | `{ action: 'retry', limit: number }` or `{ action: 'fail' }` | the `@conflict` handling |

`annotations` no longer holds raw `append` or `conflict` entries.

## Append coverage (derived, never output)

`Model.appendCoverage(cmd, boundaryEvents)`:

- `null` when `cmd.append` is absent; the default condition (FR-002) then covers every `on` fact and the boundary.
- else `{ covered, unknown, shared }`:
  - `covered`: the set of `cmd.on` facts the names select.
  - `unknown`: names that select nothing.
  - `shared`: bare names that match an alias held by several `on` facts.

Name resolution, in order: `#tag` selects every fact whose `tags` names `tag`; a bare name equal to `cmd.boundary.name` selects every fact whose event is in `boundaryEvents.get(name)`; else a bare name selects the facts with that alias; else every fact of that event.

`Model.boundaryEvents(model)`: `Map<boundaryName, Set<eventName>>` of the events recorded by commands that state each boundary.

## Validation rules (core profile)

| Rule | Severity | When | Count |
|---|---|---|---|
| `unknown-append-item` | error | `@append` or `@conflict` on a command with no `on` fact and no boundary | one per command, no per-name finding |
| `unknown-append-item` | error | `@conflict` on a command with no tag query, no boundary and no `@append` | one per command |
| `unknown-append-item` | error | an `@append` name that selects nothing, or names a shared alias | one per name |
| `guard-outside-append` | warn | a guard names the alias or event of a fact outside a written condition | one per guard and item |
| `command-boundary` | info | as today, but a written `@append` also states a scope | reworded |
| `boundaries` | info | as today, but a command with a written `@append` also states a scope | reworded |

All on the command's line.

## Parse errors (on the command's line)

- `@append` bare, empty, with a `key=value`, or with a name not matching `#?[A-Za-z_][\w-]*`.
- `@conflict` bare, `@conflict(retry)`, `retry` not a positive whole number, `@conflict(fail, retry=3)`, any other word or key.
- `@append` or `@conflict` written twice on one command.

## Board

- Command note, after `translates`, `checks`, `rejects`: `append <names joined with ", ">` and/or `retry N` or `fail`, joined with `; `; one per line that writes either, deduplicated, in source order.
- Decides-from label of a left-out fact: today's label, then `not in append`, joined with `, `.
- `checks` note entry of a left-out fact with no box: today's entry, then ` (not in append)`.
