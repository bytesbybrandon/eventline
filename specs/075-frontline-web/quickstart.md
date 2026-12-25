# Quickstart: a live frontline page in the app

## Build and test

```bash
cd products/productline/app
npm run build                    # archline, productline and frontline; module-graph check and route weights
node --test test/                # parity on every frontline fixture
npm run e2e:frontline
```

## See it

```bash
npm run dev                      # at the repository root; open the frontline address it prints
```

1. The page opens on `billing.dsl`: 1 stated and 2 suggested screens, the counts of `node products/frontline/bin/frontline-axi.mjs products/frontline/test/fixtures/billing.dsl`.
2. Pick `twitter-pure.dsl`: 5 suggested screens, and the copy table lists their `@trigger` lines.
3. Delete a closing brace: the status line shows the parse error and its line, and the last results stay, marked as earlier.
4. Click a line link in the wireframe: it scrolls the wireframe, not the page.
