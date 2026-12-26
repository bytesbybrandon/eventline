# Quickstart: The Model aspect, second slice (PR A)

From the worktree root, after `npm ci`.

1. `npm test`: the new `board-*` and `starter` tests pass with the rest.
2. In `products/productline/app`: `npm run lint`, `npm run typecheck` and `npm run build`. The weight check prints `/` under 285 kB and the drawing's chunk under 80 kB, and the hashes of `dist` and `dist-frontline` match those of the branch's base.
3. `npm run e2e:productline`.
4. `npm run dev` at the root, then open the productline app in a private window: the starter model and its drawing appear.
5. Paste `products/eventline/examples/billing.dsl`. Press `refundInvoice` and see its lines marked; click in `InvoiceStatus` and see its box selected.
6. Delete a closing bracket: the drawing stays and says it is behind. Put it back.
7. Try each diagram, the zoom controls, Show loose ends, Light board, Download SVG, the edge and Hide text.
8. Press "Add Architecture", type a line, switch to the Model, and press Ctrl+Z in the text: the line goes. Reload, then press Back: the side follows.
9. Walk PR A's rows of [parity.md](parity.md) in both apps and fill the walk columns.
