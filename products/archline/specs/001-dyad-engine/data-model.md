# Data Model: Adopt the Dyad engine

## Saved document (version 5)

| Field | Type | Meaning |
|---|---|---|
| `version` | `5` | anything else is refused |
| `arch` | string | `.arch` text; must parse with no error |
| `draft` | Draft or null | the imported model's translation, with `source.kind`, `source.name`, `source.text` |
| `requirements` | Requirement[] | `{ id, name, params, at }`; each must be a known requirement with valid params |
| `positions` | object | node id to `{ x, y }` |

No other top-level field is allowed in a saved document.

## In-memory document

The saved fields plus what `parseArch(arch).fields` derives: `mode` (`eda` | `request-response`), `persistence` (`event-sourced` | `state`), `topology` (`monolith` | `microservices`), `groupings` (`{ id, label, share: store | deployment, services }`), `scaling` (service or `og:<grouping id>` key to 1..20).
They are recomputed whenever `arch` changes and on load.

## Commands and events

As spec Appendix A; `UpdateModel` with the current `source.name` and `source.text` records nothing.

## Recording

`{ document, view }`: `document` is the saved document with `id` and `at` removed from each requirement; `view` is `normalize(project(doc))` with `mode`, `persistence`, `topology`; each node as role, kind, label, instance count (always) and sorted trace refs, plus meta; edges as `from-label -[label]-> to-label`; groups as `kind:label`; and each timeline entry as event name, summary and changes.
