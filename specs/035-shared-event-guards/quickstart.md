# Quickstart: shared event guards

1. Save the issue's model `user -> choose(id) --[small]--> [choice-made { id }] --[large]--> [choice-made { id }] --[default]--> [choice-made { id }]` and run `node bin/eventline-axi diagram eventmodel <file> -f mermaid`, then `-f dot` and `-f svg`.
   Expected: `choice-made` reads `if small · large · default` in every format, with one arrow from `choose`.
2. Add `admin -> override(id) --[urgent]--> [choice-made { id }] --[later]--> [choice-made { id }] --[default]--> [choice-made { id }]` and draw again.
   Expected: the box still reads `if small · large · default`, and one arrow from `override` is labelled `urgent · later · default`.
3. Draw `examples/swipe-right.dsl` with `-f mermaid`.
   Expected: `swiped-right` reads `if liked(pairSwipes, targetId) · default`, and `pair-matched` still reads `if liked(pairSwipes, targetId)`.
4. Run `npm test`, `node scripts/build-site.js` and `node scripts/bench.js`.
   Expected: all tests pass with only the two swipe-right goldens regenerated, and the board times stay within the P0 budget.
