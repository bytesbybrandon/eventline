# Architecture

Archline is a deterministic architecture state machine.
It maps requirement events to architecture mutations and imports eventline models as draft architecture.

## Durable boundaries

- `src/model.js` - pure ArchState baseline + reducer + replay (no DOM/storage/network).
- `src/import-eventline.js` - eventline DSL/model import and mapping to arch draft with `sourceRefs`.
- `site/` - browser UI (diagram, event panel, trace, localStorage/hash/file share).
- `bin/archline.mjs` - local CLI.

## Core flow

```text
ArchState (baseline or loaded)
  + RequirementEvent {name, params}
  -> reduce(state, event) => ArchState'
```

## Event naming

Requirement events follow `{aggregate}(-fragment)*-{past-tense-verb}`.
MVP aggregate: `architecture`.

## Guardrails

- `docs/guardrails/ARCHITECTURE.md`
- `docs/guardrails/FRONTEND.md`
- `docs/guardrails/TEST-STRATEGY.md`

## Detailed design

- `docs/design/DESIGN.md`
- `docs/design/EVENT-MODEL.md`
