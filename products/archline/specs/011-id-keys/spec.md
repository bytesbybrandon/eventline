# Feature Specification: Key services, workers and actors by @id

**Feature Directory**: `specs/011-id-keys`

**Created**: 2026-12-24

**Status**: Draft for independent review (owner delegated approval to the reviewer)

**Input**: Issue #266 (https://github.com/bytesbybrandon/productline/issues/266): "archline: key services, workers and actors by @id".
Spec 009 B9 keyed only read models by `@id`; services, workers and actors kept name keys because the `scale`, `run`, `group`, `unit` and `primary` lines name them and the fields those lines decide are keyed by name.

## Summary

A service, worker or actor whose eventline element has an `@id` is keyed by it, as read models are since spec 009 B9.
Renaming it in eventline then keeps its node id, so its saved position stays, and every `.arch` line about it keeps applying.
Every place that turns a name written in `.arch` into a service or worker key goes through one lookup in `src/domain/keys.js`, built from the draft's ids, so a line written by name and a line written by `#id` reach the same key.
Elements without an `@id` keep the keys they have today, so the recordings change only where a fixture writes an `@id` on a service.
archline is unreleased (greenfield): nothing saved with the old keys is migrated.

## What exists today

Verified on productline `origin/main` at `d436b0d` before this spec was written.

- `#id` already reads on every line: `withNames` in `src/domain/arch/extension.js` rewrites each `#id` token, block values included, to the element's current name before any module reads the statement.
  `scale #feed fixed 2`, `primary #feed { ... }`, `run #feed on functions` and `unit Social { services: #feed, UserTimeline }` all resolve today (checked by hand; `ids.each-kind` records the first two).
- The draft's `ids` list gives a service the id of the context, boundary or declared service it stands for, in that order, and a worker the id of its `worker` declaration (`idsFrom` in `src/adapters/eventline.js`).
- The commands already write `#id` when the element has one (`refFor` in `src/domain/arch/edit.js`).
- What is missing is the key: `serviceKey(name)` in `src/domain/arch/groupings.js` and the draft builder make `el:microservice:<name>`, `el:service:<name>`, `el:worker:<name>` and `el:actor:<name>`, so a rename gives the node a new id, and its position, which is keyed by node id, is lost.

## Decisions

The issue asks to decide whether those lines should accept `#id` references so a rename keeps the node, its position and its lines.
These are the coordinator's best-product decisions of 2026-12-24; each is reversible, and the owner is told.

- D1. Yes: services, workers and actors with an `@id` are keyed by it, in the read model form `el:<role>:#<id>` (`el:microservice:#orders`, `el:service:#mailer`, `el:worker:#sweeper`, `el:actor:#customer`).
- D2. A microservice takes the id of its context, else its boundary, else its declared service, the order the draft's `ids` already use.
- D3. A node takes the id of the declaration of its own role: a worker node the `worker` declaration's, a declared service the `service` declaration's, an actor the `actor` declaration's.
  The id is looked up by name, ignoring case as the draft builder already matches actor, worker and service names, wherever the element appears (a command's actor, a policy's worker), so one element is never two nodes.
  A name in `.arch` also ignores case when it is turned into a key, as service names already do; the commands write the draft's own label, so `refFor` matches it exactly.
- D4. Actors are keyed by `@id` too, though no `.arch` line names them, so a renamed actor keeps its position.
- D5. A line written by name keeps following the name: after a rename it names nothing and gets the `unknown-reference` warning, as today; archline does not rewrite it.
  The commands write `#id` already, so the lines they write survive a rename.
- D6. Adding or removing an `@id` changes the element's key once, so its saved position is dropped once; there is no migration (greenfield).
- D7. A `run` line's key for an id'd service or worker is `#<id>`, the node key without its `el:microservice:` or `el:worker:` prefix, as `computeKey` already strips it; without an id it stays the lower-cased name.
- D8. Units and groups keep their name-based ids (`og:<slug>`), the Core Service keeps `el:microservice:core`, and events, automations and boundary groups keep their keys; they are not eventline elements with an `@id` of their own, or no line needs them by id.
- D9. An `@id` written on two different elements (kind, context and name, as eventline's `duplicate-id` counts them) keys none of them: they keep their name keys, the id is left out of the draft's `ids`, and a line by it names nothing and gets `unknown-reference`, as `namesOf` already reads such an id.
  This covers read models too (spec 009 B9), so one shared id never merges two elements into one node.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Rename a service without losing work (Priority: P1)

An architect whose eventline context has an `@id` scales it, runs it on functions, puts it in a unit, gives it a primary store and drags its box; renaming the context in eventline keeps all of it.

**Independent Test**: import `contexts.dsl` with `@id(orders)` on context `Orders` in the microservices topology, write `scale #orders fixed 3`, `run #orders on functions`, `unit Shop { services: #orders, Payments }`, `primary #orders { kind: relational; replicas: 1 }`, move the node, then update the model with `Orders` renamed `Sales`.

**Acceptance Scenarios**:

1. **Given** a context with an `@id`, **When** it is imported, **Then** its microservice key and node id are `el:microservice:#<id>`.
2. **Given** the lines above and a moved node, **When** the context is renamed and the model is updated, **Then** the node id and position are kept, and `scaling`, `compute`, the unit's members and `primaries` hold the same values under the same keys.
3. **Given** the same lines written by the current name (`scale Orders fixed 3`), **When** the text is read, **Then** they reach the same keys as the `#id` lines.
4. **Given** a scale line for an id'd service, **When** ResetServiceScale runs with the service's key, **Then** the line is removed from the text; ungrouping a unit removes the unit's own lines, as before.

### User Story 2 - Workers and actors keep their place (Priority: P2)

A declared worker or actor with an `@id` keeps its node and position when renamed, and a `run` line names a worker by `#id`.

**Independent Test**: a model with `worker Sweeper @id(sweeper)` running a policy, and `actor Customer { auth: session } @id(customer)` sending a command.

**Acceptance Scenarios**:

1. **Given** the model, **When** it is imported, **Then** the worker node is `el:worker:#sweeper` and the actor node `el:actor:#customer`, each once, whether it is named in a declaration, a command or a policy.
2. **Given** `run #sweeper on functions`, **When** the worker is renamed and the model updated, **Then** the worker still runs on functions and keeps its position.
3. **Given** a declared `service Mailer @id(mailer)` that runs a policy, **When** it is imported, **Then** its node is `el:service:#mailer`.

### User Story 3 - Names keep working (Priority: P1)

A model without any `@id` behaves exactly as before.

**Acceptance Scenarios**:

1. **Given** every fixture without an `@id` on a service, worker or actor, **When** recorded, **Then** the recordings are unchanged.
2. **Given** `ids.each-kind` and `ids.renamed` (`@id(feed)` on boundary `TweetFeed`), **When** recorded, **Then** only ids change (item 011-K1): the draft service key of `TweetFeed` and the node ids of `TweetFeed` and those scoped under it (`/store`, `/p:replicas`) in the timeline; labels, edges and metrics are unchanged.

### Edge Cases

- An id that names no element reads as written and gets the warning an unknown name gets (spec 009 behavior, unchanged); an id on two different elements keys neither (D9).
- A worker that is also a declared service is the service's node, keyed by the service's id (spec 002 F3 order, unchanged).
- A policy worker with no `worker` declaration (`charger`) has no id and keeps its name key.
- A name the model doesn't have resolves to the name key, so `unknown-reference` and "(not in model)" behave as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Draft keys of services, workers and actors MUST be made by `src/domain/keys.js` only (spec 009 FR-019): `el:<role>:#<id>` when the element has an `@id` (D1 to D4), else the name key of today.
- **FR-002**: `src/domain/keys.js` MUST export the one lookup that turns a name written in `.arch` into a service or worker key from the draft's `ids`; `serviceKey`, `targetKey`, `runKey`, `primaryTarget`, `toGrouping`, the modules' `resolve`, the `scale-below-load` rule in `ops.js`, `workflowsIn` in `modules/flow.js` (whose groupings `placesOf` in `src/domain/flow.js` compares with service keys), the tenancy shard check in `modules/data.js` (whose chosen primaries it compares with service keys) and `scalesFor`, `runsFor` and `primariesFor` in `edit.js` MUST use it.
  Checks that compare two names with the same function (`repeated`, `runFor`) need no ids.
- **FR-003**: `parseArch` MUST pass the draft's `ids` to every module's `resolve`, next to `scoped`; module checks and rules read `ids` from their context, which `archReferences` and `refsOf` already fill; the edits MUST read keys with the refs they are given (`refsOf`).
  A test MUST show that a model with ids gives the same findings as the same model without them, for groups, workflows, load, units and tenancy.
- **FR-004**: For every runnable node, `computeKey(node id)` MUST equal the key `runKey` gives its current name (D7), so a `run` line applies to an id'd service or worker.
- **FR-005**: `scale`, `run`, `group`, `unit` and `primary` MUST accept `#id` and the current name alike, and a test MUST pin each.
- **FR-006**: Without an `@id` on a service, worker or actor, every key, field and recording MUST stay as it is.
- **FR-007**: The recordings MUST differ from today's only in `ids.each-kind` and `ids.renamed`, each listing item 011-K1 in the `DIFFERENCES` map of `test/golden.test.js`.
  The same two scenarios' hashes in `test/golden/projection-pin.json` change with them, and the ported Dyad test "#id works in each statement kind" in `test/dyad/arch.test.js` reads the service by its id key (011-K1).
- **FR-012**: An id shared by two different elements (kind, context and name) MUST key none of them (D9), and tests MUST pin it for two names and for one name in two contexts.
- **FR-008**: No migration, upgrade or fallback for keys or positions saved before this change (D6).
- **FR-009**: The comment at the top of `src/adapters/eventline.js`, which says eventline has no ids, MUST be corrected.
- **FR-010**: ADR-0022 MUST record D1 to D9; ADR-0020's consequence that services, workers and actors keep name keys MUST point to it; `docs/adr/README.md`, `docs/design/archline-extension.md` (deploy, data and Rollout item 5) and `README.md` MUST say that `@id` keeps a renamed element's node, position and lines.
- **FR-011**: Every new or changed function MUST keep its Performance & Risk Budget block, and `npm run measure` MUST pass (`--max-crap 30`).

### Key Entities

- **Draft key**: the id of an element's node, `el:<role>:<name or #id>`, also the key of the fields the text decides and of saved positions.
- **ids**: the draft's `{ id, kind, name }` list (kinds `command`, `read-model`, `service`, `worker`, `event`), already saved nowhere and derived from the model's source.

## Success Criteria *(mandatory)*

- **SC-001**: User Stories 1 and 2 pass as unit tests in `test/keys.test.js`.
- **SC-002**: `node --test` passes, and the recordings change only as FR-007 says, the diff showing key strings only.
- **SC-003**: `node scripts/bench.js` before and after: the 10x edit loop stays under 50 ms, and every 50x/10x ratio prints PASS (P0, `PERFORMANCE-STANDARDS.md`).
- **SC-004**: the root `npm test`, `npm run measure` and the `archline app` CI job pass; the app's pixel references are re-recorded only if the drawn output changes.

## Performance

The paths are P0 (edit loop under 50 ms at 10x).
The lookup is a find over the draft's ids per name, O(i), as `refFor` and `namesOf` already are; `i` is the number of elements with an `@id`, at most the model's size.
No new pass over the graph is added.

## Out of scope

- Rewriting lines written by name when an element is renamed (D5).
- Ids for units, groups, the Core Service, events, automations and boundary groups (D8).
- Changes to eventline or the kernel.

## Appendix: recording differences

| Item | Scenarios | Difference |
|---|---|---|
| 011-K1 | `ids.each-kind`, `ids.renamed` | `TweetFeed` has `@id(feed)` on its boundary, so its draft service key is `el:microservice:#feed`, and its node ids and those scoped under it (`/store`, `/p:replicas`) in the timeline change with it; labels, edges and metrics unchanged |
