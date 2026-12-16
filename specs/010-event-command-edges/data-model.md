# Data Model: event to command edges

No parsed-model entities change.

## Board edge

`{ from, to, kind, label }`; `kind` gains `decides`, from `evt:<event>` to `cmd:<command>`.
`label` is the distinct non-empty fact labels joined by "; ", each fact label being `*`, `window <value>` and `as <alias>` joined by ", ".

## Command node

- `checks`: the labels of the `on [...]` facts that have no event box, as today (`name`, `*`, ` (assumed)` or ` (declared)`), distinct, in source order.
- `notes`: `translates from ...`, then `checks ...` only when `checks` is not empty, then `rejects ...`.

## Generic graph edge (`boardToGraph`)

`style` is `dotted` for `decides`, `dashed` for `reads`, `solid` otherwise.

## Data flow edge

`Event log -> cmd:<name>` keeps `style: 'dashed', weak: true`; `label` becomes the events read, shortened to two names.
