# Architecture

archline is a deterministic architecture state machine.
An imported eventline model and the `.arch` text of architecture choices are folded into a document of facts; the architecture graph is projected from it.

## Durable boundaries

- `src/domain/` - pure decider (`decide`, `evolve`, `initialState`), graph helpers (`graph.js`, the only module that changes nodes, edges and groups), write ownership (`writes.js`: which services record each event and write which store, the one answer `graph.js` and the rules share; spec 009 B16, #280), the projection (`projection.js`) and its steps (`data`, `compute`, `ops`, `availability`, `tenancy`, `cdn`, `failure`, `flow`, `load`, `entry`), the timeline (`history.js`), draft keys (`keys.js`) and typed results (`result.js`).
- `src/domain/arch/` - the `.arch` text language: lexer, the `arch` extension on `@productline/kernel` (ADR-0015), the modules `style`, `deploy`, `data`, `ops` and `flow` (ADR-0017), the rules and the line edits commands make (ADR-0008, ADR-0016).
- `src/domain/commands/` - one slice per command, 26 in all, each deciding one command, with its scenarios in `test/commands/` under the same name; `decide` dispatches to them through a `Map` (ADR-0014).
- `src/features/archline.js` - `createArchline`: handlers that stamp commands from the clock and id ports, fold decider events and record the timeline.
- `src/adapters/` - eventline translation (with `@arch.cache` and `@arch.shard`), the document codec for storage, share links and files, the document store over web storage, and the default clock and UUIDv7 ids.
- `app/` - the browser app (composition root, ADR-0021); it reaches the engine only through the package name `archline-axi`.
  It is published on GitHub Pages at https://bytesbybrandon.github.io/productline/archline/ (spec 010 phase 6, `docs/guardrails/RELEASE.md`).
- `bin/archline-axi.mjs` - the CLI, archline-axi (composition root, ADR-0024): `draft`, `check`, `graph`, `metrics`, `rules` and `export` over an eventline model and its `.arch` sidecar; `bin/cli.mjs` holds the commands and `bin/output.mjs` the TOON output ([ARCHLINE-AXI.md](../../ARCHLINE-AXI.md)).

Ports (clock, ids, document store) each have one contract suite in `test/contracts/` that every adapter and test double passes (ADR-0013).

Errors are values of three kinds, `BusinessError`, `ServiceError` and `UnexpectedError`, built in `src/domain/result.js` (ADR-0012).

## Core flow

```text
command (ImportDraft | UpdateModel | EditArch | ChangeStyle | ChangePersistence | ChangeTopology
         | GroupServices | UngroupServices | ScaleService | ResetServiceScale | SetRuntime
         | SetStore | RemoveStore | SetPrimary | SetCache | SetCdn | SetTenancy
         | SetDefaultLoad | SetOperation | SetTarget | SetZones | SetResponseTime
         | SetFailure | SetDeadLetter | SetWorkflow | SetUndo) + id + at
  -> decide(doc, command) => Result<events>
  -> evolve(doc, event)   => doc
project(doc) => { mode, persistence, topology, nodes, edges, groups, operations, sized, compute, timeline, workflows, sources }
```

Commands other than `ImportDraft` and `UpdateModel` are edits of the `.arch` text, so the text holds every choice.
The document saves format 7: `version`, `arch`, the model's `source` text, `positions` and `history`; `decodeDocument(text, { parse })` translates the source again with the injected eventline parser (ADR-0019, ADR-0020).
Draft keys come from eventline `@id`s and contexts, so a renamed element keeps its node id and position (ADR-0020).

## Event bus

Event-driven split topologies (microservices and serverless) always have one bus, in both persistences; request-response split topologies have none, and services call each other directly.
A monolith has a bus only when it is event-driven over a state store.
Where a bus exists, event stores publish to it directly and state stores through their outbox relay; with no bus there is no relay (ADR-0009).
A state store that no command or policy writes has no relay either, and `arch.relay-unwritten` warns about a relay chosen for it (spec 009 B16, #273, #275).

## Event naming

Events follow `architecture-<what>-<verb>`, past tense, one concept per segment (`architecture-deadletter-set`, `architecture-responsetime-set`); the list is in `docs/design/EVENT-MODEL.md`.

## Guardrails

- `docs/guardrails/ARCHITECTURE.md`
- `docs/guardrails/FRONTEND.md`
- `docs/guardrails/RELEASE.md`
- `docs/guardrails/TEST-STRATEGY.md`

## Decisions

- `docs/adr/0007-decider-and-projection.md`
- `docs/adr/0008-arch-text-and-document-format.md` (its format part superseded by ADR-0020)
- `docs/adr/0009-style-axes-and-topology.md`
- `docs/adr/0010-local-kernel.md` (superseded by ADR-0015)
- `docs/adr/0011-productline-monorepo-home.md`
- `docs/adr/0012-typed-errors.md`
- `docs/adr/0013-document-store-and-port-contracts.md`
- `docs/adr/0014-one-slice-per-command.md`
- `docs/adr/0015-kernel-in-the-domain.md`
- `docs/adr/0016-requirements-removed.md`
- `docs/adr/0017-data-ops-and-flow-modules.md`
- `docs/adr/0018-serverless-and-run.md`
- `docs/adr/0019-timeline-saved-as-facts.md`
- `docs/adr/0020-source-only-documents-and-id-keys.md`
- `docs/adr/0021-browser-app-in-app.md`

## Detailed design

- `docs/design/archline-extension.md` (the `.arch` language)
- `docs/design/EVENT-MODEL.md`
- `docs/design/DESIGN.md` (the MVP design, superseded)
