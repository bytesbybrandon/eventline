# Data Model: stable-ids

## Parsed model changes

| Entry | New field | Present when |
|---|---|---|
| `commands[]` | `id` | that block writes `@id` |
| `views[]` | `id` | that statement writes `@id` |
| `boundaries[]` | `id` | that statement writes `@id` |
| `policies[]` (event, timer or read-model start) | `id` | the policy writes `@id` |
| `events[].declared` | `id` | the declaration writes `@id` |
| `actors[]`, `services[]` | `id`, `annotations` | `@id` is written; another annotation is written |
| `contexts[]` | `id`, `annotations` | `@id` is written; another annotation is written |
| a worker entry, with #155 | `id` | the declaration writes `@id` |

`@id` is never left in any `annotations` object.
An `id:` attribute stays in `attributes` (actors, services) or `attrs` (contexts).
A model with no `@id` gains no key anywhere.

## Id

A string matching `[a-z][a-z0-9-]*`, at most 64 characters, read by `idFrom` from the annotation's raw text, unquoted or in double quotes.
Parse errors are fixed by FR-005 to FR-007 of [spec.md](./spec.md).

## Element

One entry of `idElements(model)` per block, in source order: `{ kind, key, name, line, id }`.

| Kind | Plural | Key | Name in messages |
|---|---|---|---|
| command | commands | context and name | `command <name>` |
| read model | read models | context and name | `read model <name>` |
| boundary | boundaries | context and name | `boundary <name>` |
| policy | policies | the statement itself | `policy <policyWho>` |
| event | events | declaration name | `event <name>` |
| actor | actors | name, lower case | `actor <name>` |
| service | services | name, lower case | `service <name>` |
| context | contexts | name | `context <name>` |
| worker, with #155 | workers | exact name | `worker <name>` |

Blocks with the same kind and key are one element.
An element has an id when any of its blocks writes one; its ids are the distinct values its blocks write, in written order.

## Findings

| Rule | Profile | Severity | Category | One finding per | Line |
|---|---|---|---|---|---|
| `duplicate-id` | core | error | references | id used by two or more elements | the second user's first block writing the id |
| `id-conflict` | core | error | references | element with two or more ids | the first block writing the second id |
| `id-coverage` | eventmodeling (also slicerm, workshop) | info | hints | kind with elements both with and without ids | the first block of the first element without an id |

Messages are fixed by FR-008 to FR-011 of [spec.md](./spec.md).
