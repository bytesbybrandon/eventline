# Data Model: Recover the parse time the name resolver added

All values below are non-enumerable and stay out of `parse -f json`.

## Index (`model.scopes`)

`Map(kind -> Map(name -> value))`, kinds `view`, `command`, `boundary`, `policy`.
A value is the one entry of the scope that defines the name, or an array of entries in definition order when several scopes do (main: a `Map(scope -> entry)`).
Readers go through `pick(value, scope)` or `find`: `boxOf`, `find` (and `deps`), `repeats()`; `stepNames` reads the names only.

## Index entry

`{ kind, name, context, els, box }`, unchanged; `els` holds the elements in definition order, `box` is `Context.Name` once two scopes define the name.

## Repeats (`model.repeated`, new)

The entries one scope defines twice, in the order the index first saw the second definition; command entries appear too and `repeats()` ignores them.

## Reference resolution

| Property | Main | Branch |
|---|---|---|
| `target` | entry or null | unchanged |
| `matches` | `[target]`, the ambiguous entries, or `[]` | the ambiguous entries, or a shared empty array |
| `lost` | the missing context or `null` | the missing context, or absent |
