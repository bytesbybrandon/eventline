# Data Model: refusal exports

No parsed-model entities change, and `parse -f json` is unchanged.

The board changes on command boxes only:

- **Refusal set** (internal, never exported), per command box: for each code in declaration then branch order, `guards`, the distinct full guard texts in branch order, and `default`, true when the default route refuses with that code.
  Validation: guards compare by full text before clipping (FR-007); `always` never refuses.
- **`refusals`** (board node field, command boxes only): an array of strings, one per code, `rejects <CODE> if <guards>` built by `routeText` with guard clip 24 and line target 60, or `rejects <CODE>` for a default-only code.
  Present only when non-empty; absent from repeat boxes, read models, processors and events; never part of `sub`.
- **`notes`** (board node field): unchanged except that the `rejects ...` line is gone.
- **Graph node** (`boardToGraph` output for Mermaid and DOT): gains `refusals` copied from the board node when present.
