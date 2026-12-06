# Data Model: Hide unused elements by default

## Entities

### Board element

- **Represents**: One box drawn by the event model board.
- **Fields**:
  - `id`: stable node id such as `view:Orders`, `evt:order-placed`, `cmd:placeOrder`, `a:User`.
  - `kind`: actor, command, event, read model (`view`), policy, timer or implied read model.
  - `label`: visible name.
  - `consumers`: board or model relations that read or depend on this element.
  - `producers`: board or model relations that create or feed this element.
- **Relationships**:
  - An event may be emitted by a command or policy.
  - An event may be consumed by a command `on [...]`, a read model source, or a policy trigger.
  - A read model may be consumed by a command `from [...]`, a policy `from [...]` or a trigger.

### Usage state

- **Represents**: Whether a board element should be drawn in the filtered view.
- **Values**:
  - `used`: has a visible consumer, a direct trigger, or is a required policy support node.
  - `unused`: has no visible consumer path and is not a special-case kept node.
  - `kept-gap`: an emitted event with no consumers at all, kept visible so the gap remains visible.
- **Validation rules**:
  - A read model with a `@trigger` is `used`.
  - An implied read model, timer, processor and named policy is `used`.
  - An event with no consumers at all is `kept-gap`.
  - A command is `unused` only when every event it emits is `unused`.
  - An actor is `unused` only when every command it triggers is `unused`.

### Show-unused preference

- **Represents**: The reader's choice for one browser.
- **Fields**:
  - `value`: boolean, `false` by default.
  - `scope`: browser local storage, not model data.
- **Validation rules**:
  - Missing or unreadable value means `false`.
  - The value is never written to the model, export or share link.

## State transitions

1. **Model parsed** -> board builds the full node and edge graph.
2. **Preference loaded** -> `showUnused` is `true` or `false`.
3. **Filter applied** (when `showUnused` is `false`) -> unused nodes and their exclusive edges are removed.
4. **Board rendered** -> SVG/graph output contains only kept nodes.
5. **Toggle changed** -> preference saved, board rebuilt with the new choice.
6. **Selection invalidated** -> if the selected node was removed, selection and trace are cleared.
