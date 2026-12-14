# Data Model: always edge

## Command (changed)

| Field | Type | Notes |
|---|---|---|
| `branches` | Branch[] | Unchanged; never contains the always edge |
| `always` | `{ emits: Emission[], line: number }` or `null` | New; at most one per command |

Validation (parse errors, each on the named line):
- a second always edge: the edge's line
- `reject` after always: the edge's line
- empty `[]` after always: the edge's line
- `always` combined with other conditions: the edge's line
- always with no branch: the command's line

## Recording (derived, not stored)

`Model.recordings(cmd)` yields each branch, then one entry for `always` shaped like a branch: `guard: 'always'`, `always: true`, `default: false`, `reject: null`, `emits`, `line`.

## Policy rule (unchanged)

A guard equal to or containing `always` is a parse error on the rule's line.

## Board event node (changed)

An event first recorded by an always edge has `sub: 'always'`, and its edge from the command is labeled `always` when it is not the owning tree edge.
