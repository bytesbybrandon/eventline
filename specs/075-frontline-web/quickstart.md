# Quickstart: a live frontline page on the site

## Build and test

```bash
cd products/frontline
node scripts/build-site.mjs      # writes site/frontline.js and site/examples/
node --test                      # the parity test runs the committed bundle on every fixture
npm run measure
```

## See it

```bash
npm run dev                      # at the repository root; open the frontline address it prints
```

1. The page opens on `billing.dsl`: 1 stated and 2 suggested screens, the same counts as `node products/frontline/bin/frontline-axi.mjs products/frontline/site/examples/billing.dsl`.
2. Pick `twitter-pure.dsl`: 5 suggested screens, and the copy table lists their `@trigger` lines.
3. Delete a closing brace: the status line shows the parse error and its line, and the last results stay, marked as earlier.
4. Click a line link in the wireframe: it scrolls the wireframe, not the page.
