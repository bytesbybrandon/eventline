# Contract: outputs

## `parse -f json`

A `flows` key only when the model has a flow:

```json
"flows": [
 { "name": "PlaceOrder", "description": "A customer buys", "steps": [
   { "name": "checkout", "kind": "command", "context": "Shop", "line": 3 },
   { "name": "nope", "kind": null, "context": null, "line": 3 }
 ], "line": 2, "endLine": 4 }
]
```

## `parse` (TOON and text)

Last table, only when the model has a flow:

```text
flows[1]{name,steps,description}:
  PlaceOrder,checkout → chargeCard → shipOrder,A customer buys
```

## `validate`

| Rule | Severity | Category | Message |
|---|---|---|---|
| `flow-step` | error | references | `flow PlaceOrder: step chargCard is not a command, read model or named policy; did you mean chargeCard?` |
| `flow-step` | error | references | `flow PlaceOrder: step Cart is ambiguous: command Cart in Shop, read model Cart at the top level` |
| `flow-gap` | warn | triggers | `flow PlaceOrder: nothing connects checkout to chargeCard` |
| `flow-gap` | warn | triggers | `flow PlaceOrder: nothing triggers reserveStock` |

## `diagram flow`

Kinds: `eventmodel, context, containers, dataflow, deployment, contextmap, flow`.
Box ids `flow:<Name>:<position>`, group ids `flow:<Name>`; `NO_FLOWS` with `No flows declared. Write "flow Name { first, second }" to get a flow diagram.` when there is none; `diagrams` prints `skipped flow: ...` then.

## Library

`flowPaths(model)` from `eventline-axi` (and `window.eventline`): `{ [flowName]: string[] }`, board box ids to highlight.
