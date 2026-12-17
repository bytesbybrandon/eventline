# Quickstart: sidecar files, `--extension` and a source map

Run from `products/eventline`, with `M` a scratch folder outside the repository.

1. Write `M/shop/orders.dsl`:

   ```text
   user -> addItem(cartId, sku) @example.owner(team-a)
     --[default]--> [item-added { cartId, sku }]
   ```

   and `M/shop/ops.example`:

   ```text
   note sized for 200 rps
   owner addItem team-b
   own addItem
   ```

2. `node bin/eventline-axi validate M/shop`.
   Expected: output as today; `ops.example` is not read.
3. `node bin/eventline-axi validate M/shop --extension @productline/kernel/example`.
   Expected: an error at `ops.example:3` for the bad line, and an error `owner on command:addItem is written twice, at orders.dsl:1 and ops.example:2`; exit 1.
4. `node bin/eventline-axi validate M/shop --extension @productline/kernel/example -f json`.
   Expected: every finding has `source`; the sidecar findings have `line: null` and `source.file: "ops.example"`.
5. `node bin/eventline-axi validate M/shop --extension ./nope.js`.
   Expected: `error: Cannot load extension ./nope.js: module not found` on stderr, exit 1.
6. `node -e "console.log(Object.keys(require('eventline-axi/node').load('M/shop', { extensions: [require('@productline/kernel/example')] }).overlays))"`.
   Expected: `[ 'example' ]`.
7. `node scripts/build-site.js && git diff --exit-code site/eventline.js`.
   Expected: no difference.
