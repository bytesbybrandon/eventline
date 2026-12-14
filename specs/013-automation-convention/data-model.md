# Data Model: automation convention

No parsed-model entities change.

## Board options

`buildBoard(model, { showUnused = true, profile = 'core' })`; `render(model, kind, format, theme, { profile, showUnused, links, ... })`.
`profile` is one of `core`, `workshop`, `eventmodeling`, `slicerm`; any other value throws `Unknown profile "<x>". Choose one of: ...`.

## Board nodes

- Under core: no `implied:<event>` node.
- Under workshop, eventmodeling and slicerm: `implied:<event>` as today, `{ kind: 'view', implied: true, sub: 'implied read model', ranges }`.
- A processor fed straight by its event sits in the actor row at the column after the event.

## Board edges

- Under core, for an event-triggered policy with no fed read model: `{ from: 'evt:<event>', to: <processor>, kind: 'triggers', label }`, where `label` is the rule's guard for an unnamed policy and empty for a named one; no `projects` edge to an implied node.
- Otherwise unchanged: `evt -> implied` (`projects`) and `implied -> processor` (`reads`).

## Generic graph edge (`boardToGraph`)

`triggers` maps to `solid`, as today.

## Rule

`automation-reads-event`: id, profile `eventmodeling`, severity `info` (`slicerm: warn`), category and title unchanged; reason, fix and issue message reworded to visible, resumable pending work.
