# Quickstart: productline's app shell

From the repository root, after `npm ci`:

```bash
cd products/productline/app
npm run lint && npm run typecheck
npm run build             # both builds, then both route weight checks
npm run e2e               # archline's suite against dist/
npm run e2e:productline   # productline's suite against dist-productline/
```

To try it with live reload, run `npm run dev` at the root and open the productline address it prints.

To try the production builds on one origin:

```bash
node e2e/serve.mjs 4233
```

then open `http://localhost:4233/productline/app/`, with archline's app at `http://localhost:4233/productline/archline/app`.

The early test:
1. Paste `products/eventline/examples/billing.dsl` into the text box and press "Add Architecture".
2. Type a new command at the end of the model; the diagram shows it a moment after you stop.
3. Drag a box, then edit the model; the box stays where you put it.
4. Type half a line; the diagram stays and says it is behind the model, then catches up when the line is finished.
5. Reload; the text, the box and any style you chose are as you left them.
6. Copy the address, which ends in `#project=<id>`, into a second tab, and type in the first; the second follows when you stop typing.
