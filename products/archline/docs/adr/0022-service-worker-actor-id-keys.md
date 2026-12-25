# ADR-0022: Services, workers and actors are keyed by @id

Status: accepted (2026-12-24); extends the draft keys of ADR-0020

Spec: [specs/011-id-keys](../../specs/011-id-keys/spec.md)

## Context

ADR-0020 keyed read models and commands by their eventline `@id`, but services, workers and actors kept name keys, because the `scale`, `run`, `group`, `unit` and `primary` lines name them and the fields those lines decide were keyed by name (#266).
Renaming one of them in eventline gave its node a new id, so its saved position was lost.
The lines already read `#id`, since the parser rewrites each `#id` to the element's current name before a module reads it.

## Decision

- A service, worker or actor with an `@id` is keyed `el:<role>:#<id>` by `src/domain/keys.js`, as read models are.
- A microservice takes the id of its context, else its boundary, else its declared service; a worker, declared service or actor node takes the id of its own declaration, looked up by name wherever the element appears.
- `keys.js` has one lookup, `namedKey`, that turns a name written in `.arch` into a service or worker key from the draft's `ids`; every module's `resolve`, every check that compares such a key with a draft key, and the line edits use it.
- A `run` line's key for an id'd service or worker is `#<id>`, the node key without its prefix, as `computeKey` names nodes.
- An `@id` written on two different elements (kind, context and name, as eventline's `duplicate-id` counts them) keys none of them and is left out of the draft's `ids`, so one shared id never merges two elements; this covers read models too.
- Units, groups, the Core Service, events and automations keep their keys.
- Nothing saved with the old keys is migrated (greenfield).

## Consequences

- Renaming an element with an `@id` keeps its node, its position and the lines that name it by `#id`; the panels write `#id` whenever the element has one.
- A line that names an element by its old name names nothing after a rename and is warned about, as before.
- Adding or removing an `@id` changes the element's key once, so its saved position is dropped once.
- The recordings change only where a fixture writes an `@id` on a service (`ids.each-kind` and `ids.renamed`, item 011-K1).
