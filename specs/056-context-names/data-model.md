# Data Model: Scope names to their context

## Scope

A context name, or null for the top level.

## Element entry (in the resolver index, not in JSON)

| Field | Meaning |
|---|---|
| `kind` | `view`, `command`, `boundary` or `policy` |
| `name` | bare name as written |
| `context` | scope |
| `els` | the blocks: several for a command, one otherwise |
| `box` | `name` when only one scope defines kind and name, else `Context.Name`; the top-level element keeps `name` |

Index: `kind -> name -> Map(scope -> entry)`, stored non-enumerably on the model.
Validation: a second read model, boundary or named policy in one scope is a parse error (FR-002).

## Reference (existing objects, new non-enumerable properties)

| Holder | Existing fields | New |
|---|---|---|
| `from [...]` fact of a command or policy | `name`, `args`, ... | `target`, `matches` |
| `cmd.boundary` | `name`, `args` | `target`, `matches` |
| policy `rule.command` | `name`, `args` | `target`, `matches` |
| read model `awaits` (strings) | `awaits` | `awaitTargets`, parallel array |
| flow step | `name`, `kind`, `context`, `line` | `matches` (existing), `target` |

`target` is the entry or null; `matches` lists entries when ambiguous; an unknown qualifier sets `target` null and records the missing context for `unknown-context`.

## Resolution (state per reference)

written -> `resolved` (one entry) | `unknown` (none; existing checks report it) | `ambiguous` (several; `ambiguous-name` or `flow-step`) | `unknown context` (`unknown-context` or `flow-step`).
