# Quickstart: boundary-binding-labels

1. Draw the first reproduction model of [spec.md](./spec.md) in SVG, Mermaid and DOT.
   Expected: one group `bnd:Order` labelled `Order`; `a` has sub-label `state change · in Order(id)` and `b` has `state change · in Order(otherId)`; `otherId` appears in every format.
2. Make `b` bind `Order(id)`.
   Expected: output byte-identical to main (group `Order(id)`, sub-labels `state change`).
3. Draw the second reproduction model (shared `a`, `Order(id)` then `Order(otherId)`).
   Expected: group `Order`; the `a` card's sub-label is `state change · in Order(id) | Order(otherId)`.
4. Declare a shared `a` first `in Order(id)` and then `in Payment(id)`, with `b in Payment(id)`.
   Expected: `a` in group `Order(id)` with sub-label `state change · in Order(id) | Payment(id)`; group `Payment(id)` unchanged.
5. Make one card `@planned` and force a repeat of it.
   Expected: the card reads `planned · in Order(...)`; its repeat reads `repeat · planned`.
6. Bind one boundary with enough long keys that the bindings pass 60 characters.
   Expected: the binding part ends with ` | …` at a whole binding and is at most 60 characters, except a single first binding longer than 60, which is kept whole.
7. Bind `Ghost(x)` and `Ghost(y)` with no `boundary Ghost` declared.
   Expected: group `Ghost`, each card shows its binding.
8. Select the `boundary Order(id)` line in the playground, and follow a deployment shard link on a model with regions.
   Expected: both reach `bnd:Order`, as on main.
9. Draw every file in `examples/` and the docs blocks and compare with main.
   Expected: byte-identical.
10. Run `node scripts/build-site.js`, `npm test` and `node scripts/bench.js`, and measure the gzip size of `site/eventline.js`.
