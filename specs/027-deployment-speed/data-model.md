# Data Model: deployment diagram speed

No parsed-model entities change and no diagram output changes.

- **Bench model**: `examples/twitter-pure.dsl` plus copies 1 to n-1 of its body (system block removed), each renaming kebab-case names to `<name>-x<i>`, command calls to `<name>X<i>(` and boundary names to `<Name>X<i>` as whole words. Sizes: 2,646, 26,019 and 132,419 bytes.
- **50x-shared model**: the same with boundary names left as they are; 131,177 bytes.
- **Render recording** (one-off, not committed): one JSON line per `renderGraph` call: `testFile`, `index`, `kind` (`graph.title` suffix), `theme`, `sha256`.
- **Bench row**: `scale`, `bytes`, `parse ms`, `check ms`, `board ms`, `loop ms`, `deploy ms`.
