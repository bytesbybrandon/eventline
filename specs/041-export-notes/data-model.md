# Data Model: export notes and Mermaid escaping

No parsed-model entities change, and `parse -f json` is unchanged.
The board (`buildBoard`) does not change, so its `notes` and `refusals` fields and the guarantee goldens stay as they are.

- **Note order** (internal, `noteOrder(n)`): for a board node, `[...head, ...refusals, ...rest]`, where `head` is the leading `translates from` and `checks` notes, `refusals` is the node's `refusals` field or empty, and `rest` is the remaining notes in board order; empty for a node with neither.
- **Graph node** (`boardToGraph` output for Mermaid and DOT): `id`, `label`, `kind`, `sub`, and `notes`, the note order, present only when non-empty.
  It no longer carries `refusals`; the refusal lines are inside `notes`.
  Repeat boxes stay out of the graph, and policy, event and actor boxes have no lines, so they get no `notes`.
- **Mermaid label text**: any model-derived text inside a Mermaid label, written by `ql` with `#` as `#35;`, `<` as `#60;`, `>` as `#62;`, `&` as `#38;` and `"` as `#quot;`, in that order.
