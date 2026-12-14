# Quickstart: event to command edges

1. Write a model with `openCart` recording `cart-opened`, `addItem` reading `on [cart-opened(cartId), item-added*(cartId, window: 1h) as recent, item-added* as again, stock-reserved(sku)]` and recording `item-added`, and `closeCart` reading `on [item-added(cartId)]`.
2. Run `node bin/eventline-axi diagram eventmodel <file> > board.svg` and open it.
   Expected: a dotted arrow from `cart-opened` to `addItem`; one return arrow from `item-added` up to `addItem` labelled `*, window 1h, as recent; *, as again`; a dotted arrow from `item-added` to `closeCart`; `addItem`'s note reads `checks stock-reserved (assumed)`; the legend shows "dotted arrow = decides from (on [...])".
3. Run with `-f mermaid` and `-f dot`.
   Expected: the decides edges as `-.->` with a `linkStyle ... stroke-dasharray:1.5 3` line in Mermaid, and `style=dotted` in DOT; reads keep `-.->` with no `linkStyle` and `style=dashed`.
4. Run `node bin/eventline-axi diagram dataflow <file> -f mermaid`.
   Expected: the `Event log` to `addItem` edge is labelled with `cart-opened, item-added` (shortened).
5. Run `node scripts/bench.js` before and after, `npm test`, `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, and `node scripts/build-site.js`.
6. In the playground, hover `addItem`.
   Expected: `cart-opened` and `openCart` light, and the readout lists `cart-opened` under "Fed by".
