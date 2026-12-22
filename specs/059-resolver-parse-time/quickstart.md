# Quickstart: Recover the parse time the name resolver added

1. `npm test` from the root: all suites pass, no golden regenerated.
2. Compare JSON with main: run `eventline-axi parse -f json` on every `.dsl` under the repository on the branch and on main, and diff; expect no difference.
3. `node products/eventline/scripts/bench.js --write /tmp/50x.dsl`, then run the paired separate-process microbench of branch against main for at least 20 rounds; expect the ratio's quartile range to include 1.
4. Measure one parse's allocation with `--max-semi-space-size=64` and a heap reading around it; expect at least 500 kB less than main.
5. `node products/eventline/scripts/build-site.js`; compare `site/eventline.js` gzip with main.
6. Parse a model with `readmodel Orders` defined twice in `context Shop` and once in `context Admin`; expect the repeat error naming the first line in Shop.
