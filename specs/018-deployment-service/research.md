# Research: deployment service

## R1: Where the merge happens

- **Decision**: a new `regionWorkers(model, workers)` in `lib/diagram/system.js` returns `[{ name, label, sub, kind, triggers }]`, built once in `deployment()` and stored as `ctx.workers`; `regionReaders` adds `{ id: 'worker:' + name, label, sub, kind }` and feeds it from `feeders(ctx, triggers)`.
- **Rationale**: the list is the same in every region, so building it once keeps the per-region cost at today's. `feeders` already deduplicates boundaries through a `Set`, so the union of triggers gives one arrow per shard (FR-002).
- **Alternatives**: changing `workersOf` to key by service, rejected because containers and dataflow would change too; a `service:<slug>` deployment id, rejected because the owner kept the worker id.

## R2: The line for several spellings

- **Decision**: walk `workersOf(model)` in order; for a service entry, `sub = serviceSub(service, w.schedules[0])` is reassigned at each spelling, so the last spelling to first appear wins, exactly as containers and dataflow do today (checked: `billing` every 1 days, `Billing` on an event, `BILLING` every 2 hours gives `api, runs every 2 hours` in both).
- **Rationale**: owner decision (5), match containers precisely.
- **Note**: containers also pushes `service:<slug>` into its group members once per spelling; that duplicate is harmless and out of scope.

## R3: The id

- **Decision**: `<region>:worker:<spelling first seen>`, the first `workersOf` key that matches the service.
- **Rationale**: owner decision (5); with one spelling it is today's id, so existing `@link` targets keep working.

## R4: The worker-to-box rule for links

- **Decision**: `serviceIndex(model)` returns, for declared services that are policy workers, `serviceBox(w)` (`service:<slug>` or `worker:<w>`), `deployBox(w)` (`worker:<first spelling>` or `worker:<w>`), and `spellingsOf(slug)`. It walks policies and rules in the same order as `workersOf` in `system.js`, so the first spelling agrees.
- **Board**: `pol:<w>` opens containers `serviceBox(w)`; `policy:<name>` opens containers then dataflow for each distinct `serviceBox` of its workers.
- **Deployment**: a `<r>:worker:<w>` box opens containers `serviceBox(w)`.
- **Containers**: `service:<slug>` opens context and dataflow at the same id, then the board boxes of every spelling (`boxesOf`).
- **Dataflow**: `service:<slug>` opens the board boxes of every spelling, then containers at the same id.
- **elements()**: a policy's containers and dataflow boxes are its distinct `serviceBox`es; its deployment boxes are the ids ending in `:` plus a distinct `deployBox`.
- **Rationale**: owner decision (6). Targets not drawn are already dropped by `resolve`, so a service that is no worker, or a missing context diagram, needs no special case.
- **Alternatives**: deriving the rule from the built diagrams, rejected as a second source of the match.

## R5: Tests

- **Decision**: `test/diagram.test.js` gets a deployment test with two regions, Billing on an event, Nightly on a schedule, an unmatched `sweeper`, a case-variant set, and Mermaid and DOT checks; line 444 moves there. `test/links.test.js` gets the SC-005 test; the existing "every link lands on a drawn box" test already runs over the examples.
