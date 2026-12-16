# Data Model: event tags

## Tag

| Field | Type | Meaning |
|---|---|---|
| `name` | string matching `[A-Za-z_][A-Za-z0-9_]*`, not `window` | unique within its event |
| `expr` | string | the value as written, spaces squashed: `swiperId` or `sorted(swiperId, targetId)` |
| `fields` | string[] | every name the value reads, declared or not, without repeats, in written order |

## Event declaration (parsed model, `model.declarations`)

`{ name, fields, line, context }` as today, plus:

- `tags`: Tag[], present only when `@tags` is written.
- `annotations`: the other annotations, present only when written.

## Event (`model.events`, `parse -f json` `events[]`)

`declared` as today `{ fields, line, context }`, plus `tags` copied from the declaration when present.

## Validation rules

| Rule | Profile | Severity | Line | Fires when |
|---|---|---|---|---|
| `unsourced-tag-value` | core | warn | declaration | a tag's `fields` holds a name not in the declaration's field list; once per tag and name |
| `tags-on-recording` | core | warn | branch, `always` edge or policy rule | a recording carries `@tags` |

## Parse errors (all on the declaration's line)

- tag name of another form; repeated tag name; tag named `window`
- value outside the allowed forms
- empty `@tags()`; a second `@tags`
- `@tags` with no field list
