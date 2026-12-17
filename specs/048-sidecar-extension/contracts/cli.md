# Contract: command line

## `--extension <module>`

Taken, repeatable, by the default command, `parse`, `actors`, `commands`, `events`, `readmodels`, `boundaries`, `policies`, `triggers`, `scenarios`, `deps`, `validate`, `diagram` and `diagrams`; not by `rules` or `help`.

| Case | stderr | Exit |
|---|---|---|
| not found from the current directory | `error: Cannot load extension <module>: module not found` | 1 |
| throws while loading | `error: Cannot load extension <module>: <message>` | 1 |
| export (or its `default`) is not an object with a string `namespace` | `error: <module> does not export an extension definition` | 1 |
| the registry refuses the set | `error: <the registry's message>` | 1 |

Only `validate` reports carrier findings; other commands print as without the option.

## `validate`

- `-f json`: every finding has `source`: `{ file, line, endLine }`, or `null` when it has no line; every other field as today.
- Text: the line column is `<file>:<line>` from `source` when the model read more than one file (`.dsl` files and sidecars), else the line as today.
