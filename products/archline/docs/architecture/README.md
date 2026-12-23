# Architecture

Archline is a deterministic architecture state machine.
Requirement events and an imported eventline draft are folded into a document; the architecture graph is projected from it.

## Durable boundaries

- `src/domain/` - pure decider, requirement catalogue, graph rules, projection and metrics; `src/domain/arch/` is the `.arch` text (style, service groupings, fixed counts; ADR-0008).
- `src/domain/commands/` - one slice per command, each deciding one command, with its scenarios in `test/commands/` under the same name; `decide` dispatches to them (ADR-0014).
- `src/features/archline.js` - handlers that stamp commands from the clock and id ports and fold decider events.
- `src/kernel/` - temporary extension kernel (ADR-0010).
- `src/adapters/` - eventline translation, document codec for storage/share/file, document store over web storage and files, default clock and UUIDv7 ids.
- `site/` - browser UI (composition root).
- `bin/archline.mjs` - CLI (composition root).

Ports (clock, ids, document store) each have one contract suite in `test/contracts/` that every adapter and test double passes (ADR-0013).

Errors are values of three kinds, `BusinessError`, `ServiceError` and `UnexpectedError`, built in `src/domain/result.js` (ADR-0012).

## Core flow

```text
command (RecordRequirement | ImportDraft | UpdateModel | ChangeStyle | ChangePersistence | ChangeTopology
         | GroupServices | UngroupServices | ScaleService | ResetServiceScale | EditArch) + id + at
  -> decide(doc, command) => Result<events>
  -> evolve(doc, event)   => doc
project(doc) => { nodes, edges, groups, timeline }
```

## Event naming

Requirement events follow `entity[-qualifier]-verb`, one concept per segment.
Entity: `architecture`.

## Guardrails

- `docs/guardrails/ARCHITECTURE.md`
- `docs/guardrails/FRONTEND.md`
- `docs/guardrails/TEST-STRATEGY.md`

## Decisions

- `docs/adr/0007-decider-and-projection.md`
- `docs/adr/0008-arch-text-and-document-format.md`
- `docs/adr/0009-style-axes-and-topology.md`
- `docs/adr/0010-local-kernel.md`
- `docs/adr/0012-typed-errors.md`
- `docs/adr/0013-document-store-and-port-contracts.md`
- `docs/adr/0014-one-slice-per-command.md`

## Detailed design

- `docs/design/DESIGN.md`
- `docs/design/EVENT-MODEL.md`
