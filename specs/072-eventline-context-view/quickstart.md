# Quickstart: draw a large eventline model one context at a time

Run from `products/eventline/` on the feature branch, with dependencies installed.

1. Write the large model: `node -e "process.stdout.write(require('./test/fixtures/large-model').largeText())" > /tmp/shop.dsl`.
2. `node bin/eventline-axi /tmp/shop.dsl`.
   Expected: counts with `contexts: 20`, the contexts table, and the `--context` hint.
3. `node bin/eventline-axi contexts /tmp/shop.dsl`, then with `-f text` and `-f json`.
   Expected: 20 rows in written order; Stock uses Catalog and Orders; JSON lists are arrays.
   On a model without contexts, `contexts -f json` prints `[]` on stdout and the hint on stderr.
4. `node bin/eventline-axi diagram eventmodel /tmp/shop.dsl --context Stock -o /tmp/stock.svg`.
   Expected: exit 0; the heading reads `Shop · event model · Stock`; `product-added` is dashed and reads `recorded in Catalog`, and the legend has `stated in another context`; no Catalog command; no `assumed`, `not declared` or `not modeled` on anything another context states.
5. `node bin/eventline-axi diagram eventmodel /tmp/shop.dsl > /dev/null`.
   Expected: the whole board on stdout and one `note:` line on stderr; exit 0.
6. `node bin/eventline-axi diagram eventmodel /tmp/shop.dsl --context Stok`, then `--context stock`, then `--context Stock --links`.
   Expected: the errors in [contracts/cli.md](./contracts/cli.md); exit 1 each, nothing written.
7. `node bin/eventline-axi diagram contextmap /tmp/shop.dsl --context Stock -f mermaid`.
   Expected: Stock and only the contexts with an arrow to or from it.
8. `node bin/eventline-axi diagrams /tmp/shop.dsl --context Stock`.
   Expected: files in `diagrams/Stock/`; the flow diagram skipped, as the model has no flows.
9. `node bin/eventline-axi deps /tmp/shop.dsl product-added`.
   Expected: `context: Catalog`.
10. `node scripts/build-site.js`, then `git status --short site/assets/eventmodel.svg`, then `npm test` from the repository root.
    Expected: the build passes and leaves `site/assets/eventmodel.svg` unchanged; the whole-model diagram goldens pass unchanged; the site tests show `contexts()` working before `site/diagrams.js` loads and narrowed context map, system context and flow diagrams drawing from the bundles.
11. `npm run measure` in `products/eventline`.
    Expected: passes with no allowlisted value raised and no new entry.
12. `node scripts/bench.js` on main and on the branch.
    Expected: the whole-model cells within the 5% gate, and the new narrowed-board row.
