# Data Model: boundary-arity

No parsed-model field changes; `parse -f json` output is unchanged.

## Boundary declaration (existing)

`model.boundaries[i] = { name, params, annotations, line, context?, split? }`.
Key count: `params.length`, from `splitTop` of the declaration's parentheses; `boundary Global()` has 0.

## Boundary binding (existing)

`command.boundary = { name, args } | null`, with `args` the squashed text inside `in Name(...)`.
Argument count: `splitTop(args).length`; `""` gives 0.

## boundaryKeys (new, per check call)

`facts(model).boundaryKeys: Map<string, number[]>`: for each boundary name, the distinct key counts of its declarations in source order of first declaration.
Built in one pass over `model.boundaries`; read-only afterwards.

## Finding (new rule)

`{ severity: "warn", rule: "boundary-arity", category: "boundary", profile: "core", message, line: command.line, subject: the command }`.

Validation rules:

- No finding when `command.boundary` is null.
- `unknown-boundary` (error) and no arity finding when `boundaryKeys` has no entry for the name.
- No finding when the argument count is in the name's counts.
- Otherwise one `boundary-arity` finding with the FR-005 message.
- A shared command (#62) is a separate `model.commands` entry per declaration, so each declaration is checked on its own line.

There are no state transitions.
