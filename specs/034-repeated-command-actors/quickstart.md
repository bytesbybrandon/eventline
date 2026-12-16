# Quickstart: repeated-command-actors

1. Draw the reproduction model of [spec.md](./spec.md) in SVG, Mermaid and DOT.
   Expected: boxes `actor:save` (alice), `actor:save@bob`, `cmd:save` labelled `save(id)`; bob's arrow labelled `(other)`; both events under `cmd:save`.
2. Validate it.
   Expected: one `command-signature-mismatch` warning on line 2 naming line 1, under every rule set.
3. Make bob's line `bob -> save(id) ...`.
   Expected: no signature warning; bob's arrow has no label.
4. Write `alice -> save(id)` and `alice -> save(other)`.
   Expected: one actor box; alice's arrow labelled `(id) | (other)`; one warning.
5. Add callers `a_b` and `a-b`, and one named `a-b-2`.
   Expected: ids `actor:save@a-b`, `actor:save@a-b-2`, then `actor:save@a-b-2-2` for the actor named `a-b-2`.
6. Leave bob's declaration without a default, and add a scenario under alice expecting `other-saved`.
   Expected: `missing-default` on bob's line and `scenario-then-mismatch` on the scenario, as on main.
7. Add `item-saved -> worker -> save(id)` and draw.
   Expected: the policy's arrow reaches `cmd:save`.
8. Draw every file in `examples/` and the docs blocks and compare with main.
   Expected: byte-identical.
9. Run `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `npm test` and `node scripts/bench.js`, and measure the gzip size of `site/eventline.js`.
