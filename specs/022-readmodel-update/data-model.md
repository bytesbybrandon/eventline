# Data Model: read model update modes

## Read model (`model.views[]`, `parse -f json` `views[]`)

| Field | Type | Present | Meaning |
|---|---|---|---|
| `update` | `'inline'` or `'async'` | only when `@update` is written | how the read model keeps up with its events |
| `annotations` | object | always | no longer holds an `update` entry on a read model |

`update` is the last key of a read model, after `endLine`.
`@update` on a command, policy or boundary is not parsed and stays in that item's `annotations`.

## Event recordings (existing, read only)

`model.events.get(name).emittedBy[]` holds `{ kind, name, context, ... }` for each command and policy recording; `context` is `undefined` outside any context.
An inline read model's store is `view.context`; a folded event is in it when some recording has the same context.

## Findings

| Rule | Profile | Severity | Category | Line | Repeat |
|---|---|---|---|---|---|
| `inline-foreign-event` | core | warn | references | the read model's | once per folded event outside its store |
| `strong-async-read` | core | warn | references | the command's | once per `@strong` read of an async read model |

Messages:
- `Read model "Labels" is @update(inline) but folds "invoice-opened", which is recorded only in context Billing, so no write in its store updates it in the same transaction`
- `Command "user -> report" reads read model "ClickStats" @strong, but ClickStats is @update(async), so it can lag the write`

## Diagram labels

| Diagram | No mode (today) | Inline | Async |
|---|---|---|---|
| containers | `read model` / `read model, cache ttl 60s` | `read model, inline` / `read model, inline, cache ttl 60s` | `read model, async projector` / `read model, async projector, cache ttl 60s` |
| deployment | `read model` / `cache ttl 60s` | `inline` / `inline, cache ttl 60s` | `async projector` / `async projector, cache ttl 60s` |
| data flow | `data store, read model` | `data store, read model, inline` | `data store, read model, async projector` |

## `views` listing

`annotations` column: today's names, then `update inline` or `update async` when stated, joined with `,`.
