# Contract: the archline-axi command line

**Date**: 2026-12-25

The spec's FR-006 to FR-024 are the contract; this page lists each invocation's output in one place.
`<model>` is a `.dsl` file or a folder.

| Invocation | Flags | stdout (TOON) | stdout (JSON) | Exit |
|---|---|---|---|---|
| `archline-axi` | `-f` | `models[N]{file,arch}:` or `models: 0 results`, then `next_step[N]:` | `{ models, next_step }` | 0 |
| `archline-axi <model>` | `-f` | `description`, `model`, `arch`, `style`, `counts[5]:`, `next_step[N]:` | `{ model, arch, style, counts, findings }` | 0, or FR-012 |
| `draft <model>` | `-f`, `--mode` | the `.arch` text | `{ "arch": "<text>" }` | 0, 2 for a mode, or FR-012 |
| `check <model>` | `-f` | `check: N finding(s) in <arch>`, blank line, `findings[N]{severity,rule,message,line}:` | the diagnostics array | 0, 1 on an error finding |
| `graph <model>` | `-f` | `nodes[N]{id,role,label,detail}:`, blank line, `edges[N]{from,to,label}:` | `{ nodes, edges }` | 0, or FR-012 |
| `metrics <model>` | `-f` | `metrics:` object | the `metrics` object | 0, or FR-012 |
| `rules` | `-f` | `rules[N]{id,severity,category,title}:` | `[{ id, severity, category, title, why, fix }]` | 0 |
| `export <model>` | `-f`, `-o` | the document; with `-o`, `export:` with `wrote` and `format` | the document; with `-o`, `{ wrote, format }` | 0, or FR-012 |
| `--version`, `-v` | | the version | | 0 |
| `--help`, `-h`, `help [command]` | | the commands and their flags | | 0 |

Text output prints the same blocks through the encoder's text form: tables and objects as `name:` and `key: value, key: value` lines, and `name: (empty)` for an empty table.

stderr carries only `error: <message>`, optionally followed by `help[N]:` and its lines; FR-012 gives every message and exit code.
