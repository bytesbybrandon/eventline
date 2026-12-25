# Data Model: draw a large eventline model one context at a time

No parsed-model field changes; everything below is derived on demand and never stored on the model.

## Context name

- One per unique `context Name { ... }` name, in the order of its first block.
- `role` and `description`: from the first block in line order that states them; `role` is `core` when none does.
- `OUTSIDE`: the pseudo-context `(outside any context)`, present only when the model has contexts and some command, read model or policy is in none; never a valid `--context`.

## Context overview row (`contexts(model)`)

| Field | Type | Rule |
|---|---|---|
| `name` | string | context name, or `(outside any context)` last |
| `role` | string | as above; blank for the outside row |
| `description` | string | as above; blank for the outside row |
| `commands` | number | commands with this context |
| `readmodels` | number | read models with this context |
| `events` | number | events whose `contextOf` is this context |
| `uses` | string[] | contexts that record an event this context's elements use, first-block order, outside last |
| `usedBy` | string[] | contexts whose elements use an event this context records, same order |

In TOON and text `uses` and `usedBy` are one cell each, joined with `, `.

## Tie (`contextTies(model)`)

- `{ from, to, events: [name] }`: `from` records each event, `to` uses it, `from !== to`.
- The context map draws the ties with no `OUTSIDE` end, one arrow per pair, dashed when `from` does not publish one of the events, as today.

## Event context (`contextOf(model, name)`)

- Element names (command, read model, boundary, named policy): their `context`, `OUTSIDE` when in none and the model has contexts.
- Worker: its declaring context, else the context of the first policy by line that runs it.
- Event: the context it is declared in, else the context of the first recording statement by line, else blank.
- Blank when the model has no contexts or the name means nothing.

## Selection (board, internal)

- `{ context, commands, views, policies, workers }`, filtered from the model by `context`; the model itself when there is no context.
- State: none; built per `buildBoard` call that misses the cache.

## Board node additions

- `elsewhere: true` and `sub` of `recorded in X`, `in X` or `outside any context` on boxes drawn from outside the selection.
- Board `context`: the context name when narrowed; the heading appends it after `event model`.

## Cache key

`<profile names>|<showUnused>|<context or empty>` in the existing per-model `WeakMap`.
