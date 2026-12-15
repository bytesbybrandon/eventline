# Research: read model update modes

## R1: Parse `@update`

Decision: `updateFrom(ann, line)` uses #85's `takeOnce` for a repeated `@update`, then accepts only an object value whose raw text, trimmed, is exactly `inline` or `async`; every other form is a `ParseError` on the read model's line: `Write the update mode once as @update(inline) or @update(async)`.
Rationale: the angle form `@update<inline>` gives a plain string with no `raw`, and the bare `@update` gives `true`, so both fail the object test; the raw text check rejects `@update(mode=inline)`, `@update("inline")` and `@update(inline, async)`, which the key-value parser would otherwise key, unquote or split (FR-002).
`parseView` assigns the result after building the read model, so `update` is the last key and absent when not written (FR-003).
Alternatives considered: reading `parseKeyValues` output (hides the quoted and keyed forms); a new annotation reader (duplicates #87's raw text).

## R2: Which store records an event

Decision: an event's recording contexts are `model.events.get(name).emittedBy[].context`, with `undefined` read as "outside any context"; an inline read model's store is `view.context`, read the same way.
A folded event is fine when any recording context equals the read model's; otherwise it is reported once, however often it is folded.
Rationale: `Model.finalize` already records the context of every command and policy recording, so the check is one pass over the sources (FR-005).
An external actor's command is a command, so a webhook's recording counts in its context with no special case.

## R3: The `inline-foreign-event` message

Decision: `<where>` lists the recording contexts in `model.contexts` order, which is the order their blocks first appear in the source and so the order of their first recording, then `outside any context` last when the model records the event outside any context; one context reads `context Billing`, several read `contexts Billing and Orders` or `contexts A, B and C`; an event with no recorder reads `nothing in the model records`.
Rationale: `emittedBy` lists command recordings before policy recordings, not source order, so it cannot give the spec's order on its own; `model.contexts` can.

## R4: `strong-async-read`, `lagging-guard` and `freshness` in one place

Decision: `factIssues` decides each `from [...]` read of a command in this order: an unknown read model (`from-facts`, today), then a `@strong` read of an async read model (`strong-async-read`), then `lagging-guard` unless the read model is inline, then `freshness` (today).
Rationale: one `else if` chain means a read gets at most one of the three, which is FR-007's "no double report"; `lagging-guard` already returns nothing for `@strong`, so an async `@strong` read never reached it; skipping it for inline reads leaves `freshness` to report an inline read with no stance, as the spec requires.
`lagging-guard`'s message is not touched, so `test/fixtures/guarantee/forms.json` stays as it is.
Policy reads keep their own path in `policyIssues`, which runs neither rule today, so they are not checked.

## R5: Diagram labels

Decision: `modeOf(view)` returns `inline`, `async projector` or `''`.
Containers: `['read model', modeOf(v), cache text]` joined with `, `, which gives today's `read model` and `read model, cache ttl 60s` when no mode is stated.
Deployment: `[modeOf(v), cache text]` joined with `, ` when a mode is stated, else today's text.
Data flow: `data store, read model` followed by `, ` and the mode when stated.
Rationale: one helper, and an unstated mode leaves every label byte for byte as today (FR-009).

## R6: Inline feeding arrows

Decision: containers: for an inline read model, the folded events that some command records (from one `Set` of command recordings built once per diagram) give an arrow from `api` labelled `inline: ` and `short(events, 2)`; when none, today's `store` arrow stays.
Data flow: one index per diagram maps each event to its recorder boxes in drawing order: `cmd:<name>` for each command, then the worker or service box for each named worker in `workersOf`; an inline read model gets one arrow per recorder box, labelled `short(events it records, 2)`, then one arrow from `log` for the folded events with no recorder box, labelled `short(rest, 2)`, and no `log` arrow when every folded event has a recorder.
A policy rule with no worker has no box in data flow, so its events count as having no recorder there and keep the `log` arrow, so no event loses its path.
Deployment keeps today's `feedEdges`.
Rationale: the owner's review decisions D2 and D3; the `view:<Name>` ids stay, so `@link` targets keep working.

## R7: `views` column

Decision: `annotations: [...Object.keys(v.annotations), ...(v.update ? [`update ${v.update}`] : [])].join(',')`.
Rationale: `update` is no longer in `annotations` after parsing, and the owner asked for `update inline` in the listing (D4); the `parse` summary lists only name and params, so it does not change.
