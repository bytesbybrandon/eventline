# Data Model: draw a large eventline model one context at a time

No parsed-model field changes; everything below is derived on demand and never stored on the model.

## Context name

- One per unique `context Name { ... }` name, in the order of its first block.
- `description`: from the first block in line order that states one.
- `role`: the first block's role that is not `core`, else `core` (the parser already gives an unstated role `core`; no parser change).
- `publishes`: the union of all blocks' lists, in written order.
- `OUTSIDE`: the pseudo-context `(outside any context)`, present only when the model has contexts and some command, read model or policy is in none; never a valid `--context`.

## Context overview row (`contexts(model)`)

| Field | Type | Rule |
|---|---|---|
| `name` | string | context name, or `(outside any context)` last |
| `role` | string | as above; blank for the outside row |
| `description` | string | as above; blank for the outside row |
| `commands` | number | unique command names with this context |
| `readmodels` | number | read models with this context |
| `events` | number | events whose `contextOf` is this context |
| `uses` | string[] | contexts that record an event this context's elements use, first-block order, outside last |
| `usedBy` | string[] | contexts whose elements use an event this context records, same order |

In TOON and text `uses` and `usedBy` are one cell each, joined with `, `.

## Tie (`contextTies(model)`)

- `{ from, to, events: [name] }`: `from` records each event, `to` uses it, `from !== to`.
- Order: events in index order, then recording context, then using context, which is today's context map edge order.
- The context map draws the ties with no `OUTSIDE` end, one arrow per pair, dashed when `from`'s union of `publishes` lacks one of the events, as today.

## Event context (`contextOf(model, name)`)

- Element names (command, read model, boundary, named policy): their `context`, `OUTSIDE` when in none and the model has contexts.
- Worker: its declaring context, else the context of the first policy by line that runs it.
- Event: the context of the first recording statement by line (commands and policies alike; `OUTSIDE` when it is in none); only while nothing records it, the context it is declared in; else blank.
- `emittedBy` entries carry no line, so `contextOf` builds one lookup per call from the commands' and policies' `line` (event name to first recording line and context), O(c·β·m + p·r·m).
- A name resolves as `deps` resolves it: bare or `Context.Name`; an ambiguous bare name returns `''` and the CLI reports it as `deps` does.
- Blank when the model has no contexts or the name means nothing.

## Selection (board, internal)

- `{ context, commands, views, policies, workers }`, filtered from the model by `context`; the model itself when there is no context.
- State: none; built per `buildBoard` call that misses the cache.

## Board node additions

- `elsewhere: true` and `sub` of `recorded in X`, `in X` or `outside any context` on boxes drawn from outside the selection.
- Legend item `elsewhere`, `stated in another context`, present only when some node has `elsewhere`.
- Board `context`: the context name when narrowed; the heading appends it after `event model`.

## Cache key

Both `key` and `fullKey` are `<profile names>|<showUnused>|<context or empty>` in the existing per-model `WeakMap`, so a narrowed full board and a narrowed pruned board are cached apart from the whole model's.
