# Data Model: tag queries

## Tag query

| Field | Type | Meaning |
|---|---|---|
| `name` | string matching `[A-Za-z_][A-Za-z0-9_]*`, not `window` | unique within its fact |
| `expr` | string | normalized as #83: `swiperId` or `sorted(swiperId, targetId)` |
| `fields` | string[] | every name the value reads, input or not, without repeats, in written order |

## On fact (`cmd.on[]`, `parse -f json` `commands[].on[]`)

`{ name, wildcard, args, freshness?, optional?, alias? }` as today, plus:

- `tags`: Tag query[], in written order, present only when written.
- `args`: the non-tag entries in written order joined with `, `; `''` when every entry is a tag.

Facts in read model sources and in `from [...]` never have `tags`.

## Query meaning

- Tags in one fact: an event matches all of them.
- Facts in one `on [...]`: separate query items, an event matches any of them.
- `in Name(key)` with tag queries: the decision reads the boundary's events and the tag query items.

## Validation rules

| Rule | Profile | Severity | Line | Fires when |
|---|---|---|---|---|
| `unknown-tag-query` | core | warn | command | a queried tag is not in the event's declared tags (once per tag), or the event is not declared (once per fact) |
| `unsourced-tag-query` | core | warn | command | a tag query's `fields` holds a name that is not a parameter, an `in` boundary argument or a `@dedupe` or `@correlate` key; once per tag and name |
| `command-boundary` | core | info | command | the model has boundaries and the command has neither `in Name(key)` nor a tag query |
| `boundaries` | core | info | none | the model has commands, no boundary, and no command with a tag query |

## Parse errors (on the statement's line)

- `#` with no name, a space after `#`, or a name that is not a tag name.
- `#name` with no `: value`.
- A value that is not one name or `sorted(...)` of two or more names.
- The tag name `window`.
- The same tag twice in one fact.
- A `#` entry in read model sources, a command's `from [...]` or a policy's `from [...]`.
