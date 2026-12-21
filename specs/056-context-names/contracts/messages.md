# Contract: messages and outputs

## Parse errors (at the second definition's line; `first` carries the first line)

- `read model ShortUrls is defined twice in Navigation (first on line 12); a read model is defined once in its context`
- `boundary Slice is defined twice at the top level (first on line 3); a boundary is defined once outside any context`
- `policy Notify is named twice in Billing (first on line 8); a policy name is unique in its context`
- Folder, mapped by `lib/folder.js`: `billing.dsl: read model ShortUrls is defined twice in Navigation (first in orders.dsl on line 4); a read model is defined once in its context (line 9)`

## Findings

| Rule | Profile | Severity | Line | Message |
|---|---|---|---|---|
| `ambiguous-name` | core | error | referrer | `Command "ShortUrlUser -> navigateTo" reads read model "ShortUrls", which Management and Navigation define; write "Management.ShortUrls" or "Navigation.ShortUrls"` |
| `unknown-context` | core | error | referrer | `Command "ShortUrlUser -> navigateTo" reads read model "Mgmt.ShortUrls", but the model has no context "Mgmt"` |
| `cross-context-read` | eventmodeling (and workshop, slicerm) | info | reader | `Command "ShortUrlUser -> navigateTo" in Navigation reads read model "ShortUrls" of Management; contexts usually share published events, not read models` |
| `flow-step` | core | error | step | `flow PlaceOrder: step checkout is ambiguous: command Shop.checkout, command Admin.checkout; write the step with its context` |
| `flow-step` | core | error | step | `flow PlaceOrder: step Shp.checkout names context Shp, which the model does not have` |
| `boundary-arity` | core | warn | command | `Command "user -> place" binds boundary Order with 3 arguments, but Order declares 2 keys` |

Referrers: `Command "<actor> -> <name>"`, `Policy <policyWho>`, `Read model "<name>"`. Verbs: `reads read model`, `is in boundary`, `runs command`, `awaits command`, `appends to boundary`.

## CLI

- `deps <file> <Context.Name>` resolves one element; a bare name in several scopes exits non-zero listing each `Context.Name`.
- `deps` labels: bare when one scope defines the name, else qualified, such as `command:Navigation.navigateTo`.

## Diagram ids

Bare when one scope defines kind and name; `Context.Name` otherwise (`view:Navigation.ShortUrls`, `cmd:Shop.checkout`, `bnd:Shop.Cart`, `policy:Billing.Notify`, `actor:Shop.checkout`, `<region>:view:Shop.Orders`, `<region>:shard:Shop.Cart`).
