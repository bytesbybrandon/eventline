# Contract: scripts/measure.js

## Command

`node scripts/measure.js <package> [paths...] [--all] [--json] [--max-cc N] [--max-crap N|tier] [--no-coverage]`

- `--max-crap N`: exit 1 when a function not allowed has an exact CRAP above `N`, as today.
- `--max-crap tier`: exit 1 when a function not allowed has a one-decimal CRAP above its tier's limit (P0 10, P1 15, P2 25).
- Anything else after `--max-crap` is a usage error.

## Output

- The table and its summary line, as today, with the names of data-model.md.
- One line per note on stdout, one line per error on stderr; exit 1 when there is an error.

Error lines:

- `<file>:<line> <name> has CRAP <x>, over <limit>`
- `<file>:<line> <name> has CRAP <x>, over its recorded <y>`
- `<key>: an allow entry must be { "crap": <number>, "why": <text> }`

Note lines:

- `<file>:<line> <name> has CRAP <x>, over <limit>, allowed: <why>`
- `<file>:<line> <name> measured <x>, recorded <y>: lower the entry`
- `<file>:<line> <name> is allowed but no longer over <limit>: remove it from the allow list`
- `<key> is allowed but matches no function: remove it from the allow list`

`<limit>` is the number given, or `the P0 limit 10` style text in tier mode.
`<key>: allow ...` errors are raised when the package is read, before measuring: `allow` must be a plain object, each entry a non-null, non-array object with a finite `crap` and a non-empty string `why`.

## Callers

| Package | Command | Allow entries |
|---|---|---|
| `products/eventline` | `node ../../scripts/measure.js . --max-cc 30 --max-crap tier` | 51 |
| `products/archline` | `node ../../scripts/measure.js . --max-crap 30` | none |
| root | `node scripts/measure.js . --max-crap 30` | none |
