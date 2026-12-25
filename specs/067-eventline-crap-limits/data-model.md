# Data Model: eventline CRAP limits in CI

No parsed-model entities change.

## Allow entry

In `measure.allow` of a package's `package.json`.

- key: `<file> <name>`, where `file` is package-relative and `name` is the reported name (see Names).
- `crap`: a number, the one-decimal CRAP the function is allowed up to.
- `why`: text; in eventline, `specs/067 batch Bn (<file or files>)`.

`allow` must be a plain object, and each entry a non-null, non-array object with a finite number `crap` and a non-empty string `why`; anything else is an error naming the key, raised when the package is read.

## Names

- A named function keeps its name.
- An anonymous function inside a named one is `(anonymous in <nearest enclosing name>)`, where the enclosing name is the raw name, without an ordinal.
- An anonymous function with no named function around it is `(anonymous, line N)`.
- A name that occurs more than once in a file, anonymous names included, is suffixed ` #1`, ` #2` and so on, in source order, on every occurrence.

## Outcomes per function

The limit is the tier's CRAP limit in tier mode, or the number given; against the limit, the score is the one-decimal `crap` in tier mode, or the exact `score` with a number.
Against a recorded value, the score is always the one-decimal `crap`.

| Score against limit | Entry | Outcome |
|---|---|---|
| at or under | none | nothing |
| at or under | present | note: allowed but no longer over the limit, remove the entry |
| over | none | error: CRAP over the limit |
| over | `crap` at or above the score | note: allowed; when `crap` is above the one-decimal score, also `measured X, recorded Y: lower the entry` |
| over | `crap` below the score | error: CRAP over its recorded value |

An entry whose key matches no function gets its own note: it matches no function, remove it.
