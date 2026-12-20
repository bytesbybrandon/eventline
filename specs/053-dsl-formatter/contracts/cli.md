# Contract: `eventline-axi format <file|folder> [--write] [--check]`

`--write` and `--check` together are a usage error: stderr message, exit 1.

| Form | stdout | stderr | Exit | Writes |
|---|---|---|---|---|
| `format file.dsl` | the formatted model | nothing | 0 | nothing |
| `format folder` | per `.dsl` file in name order: `// <path relative to the folder>`, the file formatted; one blank line between sections | nothing | 0 | nothing |
| `--write` | each changed file's path, one per line (nothing when none changed) | nothing | 0 | each changed file |
| `--check`, all formatted | nothing | nothing | 0 | nothing |
| `--check`, some not | each unformatted file's path, one per line | nothing | 1 | nothing |
| target missing | nothing | `error: file not found: <target>` | 1 | nothing |
| a part, or the joined folder model, does not parse | nothing | `error: parse failed: <file>: <message> (line N)` in the file's own numbering; a joined-model error is mapped back to its part through `folder.load`'s `locate` | 1 | nothing, in any mode |
| `FormatError` on a file | nothing | `error: <file>: <FormatError message>` | 1 | nothing, in any mode |

- File paths are printed as given on the command line for a file, and relative to the folder for a folder's parts.
- A folder is validated with `folder.load(target)` before anything is formatted; then every part is formatted, and only when every part succeeds does any output or write happen.
- Only `*.dsl` files directly in the folder, as `folder.load` reads them; sidecars, subfolders, dot files and `--extension` modules are never formatted or printed.
