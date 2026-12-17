# Data Model: worker-declarations

## Worker declaration (new)

One entry of `model.workers`, in written order:

| Field | Type | Present |
|---|---|---|
| `name` | string, as written | always |
| `attributes` | object of key to string, or `true` for a bare key | always (`{}` with no block) |
| `annotations` | object, as `parseAnnotations` keeps it | only when an annotation is written |
| `notes` | array of `@note` texts | always (`[]` with none) |
| `line` | number, the line of `worker` | always |
| `context` | string, the enclosing context's name | only inside a context |
| `id` | string, from `@id` | added by #154, only when written |

Identity: the exact name; a name is declared once across the model (parse error otherwise).

## Changed shapes

- `Model.toJSON()`: `workers` after `services`, only when `model.workers` is not empty.
- `eventline-axi actors -f json`: today's array when no worker is declared; otherwise `{ "actors": [...today's rows], "workers": [{ name, attributes, notes }] }`, where `attributes` and `notes` are the joined strings the TOON table shows.
- Finding subject: `{ kind: 'worker', name, line, endLine }` with `endLine` equal to `line`.
- Board node for a declared worker no policy runs: id `pol:<name>`, lane `actor`, `kind: 'policy'`, `sub: 'worker'`, `fullNotes` the worker's notes, `notes: []`, `ranges: [[line, line]]`, no edges.

## Policy worker (unchanged)

`policy.rules[].worker`: matched to a worker declaration exactly and to a service declaration without regard to case.

## New rules

| Rule | Profile | Severity | Category | Line |
|---|---|---|---|---|
| `worker-kind-conflict` | core | error | references | the worker's |
| `worker-unused` | core | warn | hints | the worker's |
| `worker-undeclared` | eventmodeling | info | references | the first rule that runs the worker |

Messages are fixed by FR-006 to FR-008 of [spec.md](./spec.md).
