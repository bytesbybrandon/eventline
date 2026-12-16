# Quickstart: refusal exports

1. Save the issue's model `user -> choose(id) --[bad]--> reject INVALID --[worse]--> reject BLOCKED --[default]--> [choice-made { id }]` and run `node bin/eventline-axi diagram eventmodel <file> -f mermaid`, then `-f dot` and `-f svg`.
   Expected: the exact Mermaid and DOT nodes in spec US2 scenario 1, and the SVG shows `rejects INVALID if bad` and `rejects BLOCKED if worse` under `choose(id)`.
2. Add `--[vip]--> [vip-chosen { id }]` before the default branch and draw again.
   Expected: `vip-chosen` still reads `if vip`, the refusal lines are unchanged, and no node is added for a refusal.
3. Draw `examples/username.dsl` with `-f mermaid`.
   Expected: the `claimUsername` node ends with `<br/>rejects TAKEN if count(username-claimed)…`.
4. Draw `examples/payment-webhook.dsl` (no refusals) in every format and compare with main at the merge base.
   Expected: byte-identical output.
5. Run `npm test`, `node scripts/build-site.js` and `node scripts/bench.js`, and gzip `site/eventline.js`.
   Expected: all tests pass with only the four refusing goldens regenerated, the board stays within the P0 budget, and the bundle stays under 60,000 bytes gzip.
