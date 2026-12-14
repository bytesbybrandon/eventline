# Research: automation convention

## R1: Where the rule set enters the board

- **Decision**: `buildBoard(model, { profile })`, validated against `PROFILES` from `lib/rules/catalogue.js`, throwing the same "Unknown profile" error `check` throws; `layoutBoard(model, todo)` where `todo = profile !== 'core'`.
- **Rationale**: `render` already forwards board options (`showUnused`); the catalogue is pure and does not require the board, so no import cycle (`profile.js` requires `board.js`, not the reverse).
- **Alternatives considered**: a flag on the model (a model does not change after parse and is shared by check and render); a separate `todo` option (two names for one choice).

## R2: Drawing the event straight into the processor

- **Decision**: in `gateOf`, under core and with no fed read model, return the event box `evt:<event>` as the gate. `wireInputs` draws the gate edge as `triggers` when `gate.kind` is `timer` or `event`, else `reads`.
- **Rationale**: the rest of the policy phase is unchanged: `placeProcessor` puts the processor after `gate.col`, which is the event's column, so it lands in the next column; `ruleMembers` already lists the trigger event and dedupes; `sibKey` becomes `evt:<event>`, so two policies on one event still stack their processors.
- **Alternatives considered**: a new edge kind (owner chose `triggers`); keeping the implied node and hiding it (leaves a phantom column).

## R3: Cache

- **Decision**: `const boards = new WeakMap()` of model to `Map` keyed `${profile}|${showUnused}`; the unpruned board of a profile is built once and reused for its pruned twin.
- **Rationale**: the two current WeakMaps would hand an eventmodeling board to a core caller.
- **Caching budget line**: "WeakMap keyed by the model, then a Map keyed by rule set and showUnused, so boards are dropped with their model".

## R4: Legend

- **Decision**: the "implied read model" entry is added only when `board.nodes.some((n) => n.implied)`; the arrow line gains "solid arrow from an event = starts an automation" only when `board.edges.some((e) => e.kind === 'triggers' && e.from.startsWith('evt:'))`.
- **Rationale**: same pattern as the declared-event entry and the #103 dotted entry.

## R5: CLI

- **Decision**: `-p, --profile <name>` on `diagram` and `diagrams`, help text matching `validate`. `run` already catches and prints `error:`; `runAll` checks the profile once against `PROFILES` before the loop, prints `error: Unknown profile ...` and sets exit code 1.
- **Rationale**: `runAll` rethrows anything that is not `NO_REGIONS` or `NO_CONTEXTS`, which would print a stack.

## R6: Links and other callers

- **Decision**: `lib/diagram/links.js` keeps calling `buildBoard(model)` (core).
- **Rationale**: implied read models have no links, and every other node id is the same under every rule set, so the link map does not depend on the rule set.

## R7: Playground

- **Decision**: `renderOpts` adds `profile: pgProfile`; the selector already redraws and the hash already carries the profile.
- **Rationale**: the click-to-source tie (`closer`) only matters when an implied box shares lines with its processor, which now happens only under the Event Modeling rule sets; its test moves to eventmodeling.
