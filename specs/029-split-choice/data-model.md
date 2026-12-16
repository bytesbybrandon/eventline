# Data Model: the split choice

## Boundary

Gains an optional `split: "refuse" | "accept"`, present only when `@split` is written; `annotations` no longer holds `split`.
JSON key order: `name`, `params`, `annotations`, `line`, then `split`.

## Command

Gains an optional `split: "refuse" | "accept"`, present only when the command has no boundary and writes `@split`.
A command with a boundary never carries `split`; writing it there is the FR-004 parse error.

## Finding: split-guard

| Field | Value |
|---|---|
| rule | `split-guard` |
| profile | core |
| severity | warn |
| category | boundary |
| line | the command line |
| message | R3 in research.md |

At most one per command.
`@accept(rule="split-guard", reason="...")` on the command marks it accepted.

## Region count

`Model.regionCount(statement, all)`: `@cost(regions=n)` on the statement, capped at `all`, else `all`, where `all` is the number of regions the system block declares.

## Listings

| Listing | Column | Present when | Value |
|---|---|---|---|
| `boundaries` | `split`, after `shardKey` | some boundary states `@split` | stated value or empty |
| `commands` | `split`, last | some command states `@split` | stated value or empty |
