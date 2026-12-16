# Data Model: shared event guards

No parsed-model entities change, and `parse -f json` is unchanged.

The board gains one internal value, built while drawing and never exported:

- **Route set**, per command box id and event name: `guards`, the full guard texts in declaration order then branch order with repeats dropped; `default`, true when any default branch records the event; `always`, true when the `always` group records it.
  Built from every command group that shares the box, in board order.
  Validation: a guard compares by its full text (FR-006); a refusing branch records nothing and adds no route.
- **Event box condition** (`sub`): built from the owning box's route set with the `if ` prefix, guard cap 30 and total cap 60.
- **Arrow label** from a box that does not own the event: built from that box's route set with no prefix, guard cap 24 and total cap 48; the owning box's tree line stays unlabelled.
