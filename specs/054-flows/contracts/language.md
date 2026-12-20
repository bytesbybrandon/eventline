# Contract: the flow statement

```eventline
flow PlaceOrder "A customer buys what is in their cart" {
  addItem, checkout,   // comments are allowed
  chargeCard, reserveStock,
  shipOrder,
}
```

| Input | Result |
|---|---|
| `flow Name { a, b }` at the top level | a flow |
| `flow Name "text" { a }`, `{` on the next line, trailing comma | a flow |
| `flow Name {}` or `flow Name { , }` | parse error `flow Name names no steps; write flow Name { first, second }` |
| a second `flow Name` | parse error `flow Name is declared twice (first on line N); a flow name is unique across the model` |
| `flow Name { a }` inside `context C { }` | parse error `A flow goes at the top level, outside any context` |
| `flow from { a }` | parse error, as on `main` |
| `flow -> w -> c()`, `flow { id } -> ...`, `flow --[g]--> ...`, `flow -[g]-> ...`, `flow @note("x") -> ...`, `flow from [V] -> ...`, `flow` then a line break then `-> ...` | a policy on an event named `flow`, as on `main` |

Steps resolve per the spec's FR-004; connections per FR-005 and FR-019; findings per FR-006.
