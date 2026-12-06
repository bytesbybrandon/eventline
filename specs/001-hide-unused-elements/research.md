# Research: Hide unused elements by default

## Decision: Filter in the board layer, not the parser or model

- **Decision**: Compute and apply the unused filter in `lib/diagram/board.js` when building the board graph, controlled by an option.
- **Rationale**: Unused is a view concern. The model must still hold every declared element so validation, CLI commands and other diagrams remain complete.
- **Alternatives considered**: Filter in `Model.finalize()` was rejected because it would change validation and every consumer. Filter only in SVG rendering was rejected because hidden nodes would still take layout space and appear in graph exports.

## Decision: Library default keeps showing all elements

- **Decision**: `buildBoard(model, options)` and `render(..., options)` default to showing every element (`showUnused: true`). The playground and the app pass `showUnused: false` by default.
- **Rationale**: This preserves CLI and API behaviour, satisfies the constitution's "draw only what the model states" rule for the library, and limits the default filter to the interactive board surfaces named by the spec.
- **Alternatives considered**: Changing the library default to hide was rejected because it would change CLI diagram output and surprise existing API callers.

## Decision: Define "used" from model references, then prune the board graph

- **Decision**: Mark a read model as used when any command reads it in `from [...]`, any policy reads or starts from it, or the read model has a `@trigger`. Mark an event as used when it is recorded, checked by a command, or consumed by a policy trigger or a used read model. Then prune a dead branch upstream: remove commands whose every emitted event is hidden, then actors whose every command is hidden.
- **Rationale**: The rule is easy to explain and test, and it matches the spec. It uses existing model relations and the placed board graph for cascade membership.
- **Alternatives considered**: A pure graph reachability pass over board edges was considered, but it is harder to explain around special cases like zero-consumer emitted events and implied read models.

## Decision: Special cases

- **Decision**: Keep an emitted event that has no consumers at all. Keep every implied read model, unnamed processor, timer and named policy. Keep a read model that has a `@trigger`.
- **Rationale**: A zero-consumer emitted event is a possible modeling gap. Implied read models, timers and processors exist only to explain a visible policy and have no independent clutter value.
- **Alternatives considered**: Hiding zero-consumer emitted events was rejected in clarification. Hiding implied read models was rejected because it would sever a visible policy from its trigger.

## Decision: Preference storage

- **Decision**: Store the checkbox state in browser local storage under a dedicated key, read on mount, and pass it to each board draw. Do not store it in the model, exports or shared links.
- **Rationale**: The preference is a browser view choice and must survive reloads and model switches, while new readers still start filtered.
- **Alternatives considered**: Per-model storage was rejected because the choice is about reading comfort, not model content. URL storage was rejected because it would change shared links.

## Decision: Selection and trace after hiding

- **Decision**: When the selected or traced node is no longer in the drawn board, clear the selection and trace message.
- **Rationale**: A selection pointing at a hidden node would leave the editor and board out of sync.
- **Alternatives considered**: Keeping a hidden selection was rejected because the user cannot see or navigate to it.
