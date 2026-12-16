# Research: boundary-arity

## R1: How to count a binding's arguments

Decision: export `splitTop` from `lib/parser.js` and count `splitTop(cmd.boundary.args).length`.
Rationale: the parser builds a declaration's `params` with `splitTop(sc.balanced())`, which splits on top-level commas, ignores commas inside `()`, `[]`, `{}` and strings, and drops empty parts; using the same function makes a binding and a declaration count the same way, which is Q4's answer and FR-002.
`cmd.boundary.args` is the squashed text, and squashing only collapses whitespace, so it does not change the split.
Alternatives considered: store a split `argList` on the binding in the parser, which changes `parse -f json` output and the guarantee goldens for no gain; a second splitter in `lib/rules/`, which could drift from the parser's.

## R2: Where the declared counts come from

Decision: `facts()` builds `boundaryKeys: Map<name, number[]>`, the distinct `params.length` of each name's declarations in source order of first declaration.
Rationale: one pass over `model.boundaries` per `check`, as `splitIssues` builds its declaration map; `unknown-boundary` then becomes `!f.boundaryKeys.has(name)`, replacing an O(b) scan per command (FR-010).
Q3's answer needs every declared count, and the message lists them in source order (FR-005).
Alternatives considered: build the map inside `placementIssues`, which runs per command and would rebuild it each time; reuse `splitIssues`'s map, which is local to that function and holds declarations, not counts.

## R3: Message and plurals

Decision: a small helper formats the counts as FR-005 states: `2`, `1 or 2`, `1, 2 or 3`, then `key` when the list is exactly `[1]`, else `keys`; the supplied count takes `argument` when it is 1, else `arguments`.
Rationale: FR-005 fixes the text; tests assert it exactly for 0, 1, 3 and for two and three declared counts.
Alternatives considered: `Intl.ListFormat`, whose wording depends on the locale and which adds nothing over a two-line join.

## R4: Existing output

Decision: no golden, example or docs block changes.
Rationale: a scan of the 32 complete models among tracked `.dsl` files and `eventline` blocks found no binding whose count differs from its declaration; the guarantee fixture `stray.json` has `unknown-boundary` findings, which keep their text, line and order.
The arity finding comes right after where `unknown-boundary` would, within `placementIssues`, so the order of every existing finding is unchanged.

## R5: Catalogue example

Decision: bad is `// counterexample` then `actor user`, `event order-placed { orderId, tenantId }`, `boundary Order(orderId, tenantId)` and `user -> place(orderId, tenantId) in Order(orderId)` with an `on [order-placed*(orderId)]` fact and a default branch recording `order-placed { orderId, tenantId }`; good binds `in Order(orderId, tenantId)`.
Rationale: FR-007 requires the bad example to give `boundary-arity` and no other `warn` or `error`, and the good one none; the declared actor and the `on` fact avoid `unknown-actor` and keep `command-inputs` silent, and the exact text is confirmed by a test during the build.
Alternatives considered: the issue's two-line model, which gives two other information findings, acceptable but noisier as documentation.

## R6: Contexts

Decision: the lookup is global, by name only, as `unknown-boundary`'s is.
Rationale: boundaries carry `.context`, but names are not scoped to contexts until #51; Q3's "any declaration" keeps a model with one name in two contexts free of false warnings when either count matches.
