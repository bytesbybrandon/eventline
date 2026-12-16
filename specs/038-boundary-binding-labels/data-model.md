# Data Model: boundary-binding-labels

No parsed-model entities change; `command.boundary` is already `{ name, args }` with `args` squashed.
The board's internal command group, built by `commandGroups`, gains `bindings: [{ name, args }]`, the distinct bindings of every declaration of the name in source order of first appearance; `boundary` keeps its meaning (the first declaration that names one).
A board group keeps `{ id: "bnd:<name>", label, kind: "boundary", members, sub }`; its `label` is `<name>` when its member cards bind `<name>` with more than one distinct `args`, else `<name>(<args>)` as on main.
A command card's `sub` gains ` · in <binding> | <binding> ...` (capped at 60 characters for the binding part) when FR-005 selects it; repeat boxes never gain it.
