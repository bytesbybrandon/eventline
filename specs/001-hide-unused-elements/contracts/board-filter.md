# Contract: Board unused-element filter

## Library

### `buildBoard(model, options?)`

- `options.showUnused` (boolean, default `true`): when `false`, remove unused elements from the returned board graph.
- Returns the same board shape as today: `{ title, lanes, nodes, edges, slices, groups, cols }`.
- When `showUnused` is `true`, output is identical to the pre-feature board for the same model.
- When `showUnused` is `false`, no unused read model node is present and no edge references a missing node.

### `render(model, kind, format, theme, options?)`

- `options` may include `showUnused` for `kind === 'eventmodel'` / `event-model`.
- `options.links` keeps its existing meaning.
- Other diagram kinds ignore `showUnused`.

## UI

### Playground

- Adds a two-state control with an accessible label that names unused elements.
- Default state is off when no saved preference exists.
- The control state is saved per browser and reapplied on mount and model switch.
- The control does not change the shared hash, model text, or CLI output.

### App

- Uses the same playground control and the same stored preference.
- Layout and theme behaviour remain unchanged.
