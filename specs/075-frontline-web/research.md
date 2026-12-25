# Research: a live frontline page in the app

## R1: A third build mode, or a route in the productline build

- Decision: a third mode, `frontline` (option a), as the team lead recommended.
- Evidence: the mode already picks the base, the output folder, the route copies and `@/route-table` in `vite.config.ts`, so a third value adds one branch per choice and one `FORBIDDEN` list.
  A route in the productline build (option b) would put frontline's 119 kB page chunk and its examples in productline's graph, and would need the project store's page shell, which spec 074 is changing.
  A frontline-alone page is what the Screens aspect later moves into productline, so the mode costs nothing later.
- Rejected: option b, for the reasons above.

## R2: Keeping archline's engine out of the frontline build

- Decision: a frontline entry, `src/frontline-main.tsx`, swapped into `index.html` by a `transformIndexHtml` hook with `order: "pre"` in this mode.
- Evidence: in the prototype, the shared `src/main.tsx` put 64 modules of `products/archline/src` in the frontline graph and made the entry chunk 124.87 kB; the swap made it 84.06 kB.
  The hook without `order: "pre"` did not change the build's input.
- Rejected: editing `src/main.tsx`, which both other builds and spec 074 use; an alias that stubs `@/lib/engine`, which would hide the engine from a reader of `main.tsx`.

## R3: Which eventline the page runs

- Decision: the app's `eventline-axi`, which is the same 1.29.0 tarball the CLI pins.
- Evidence: from the app, `eventline-axi` resolves to `products/productline/node_modules/eventline-axi` 1.29.0; from `products/frontline`, to its own 1.29.0.
  Under the workspace's 1.30.0, `report` and `html` are byte-equal on all six fixtures, so spec 074's pin move is not expected to break parity.

## R4: Parity without reaching into another package

- Decision: the app's test runs `runFrontline` and compares with `frontline()` plus the rows on the `eventline-axi` a `createRequire` at `frontline-axi`'s entry yields, and runs the binary once.
- Rationale: `test/product-boundaries.test.js` forbids a relative import into another package. Package names, `createRequire` and reading files are allowed, and the rows are proven equal to the CLI's tables in frontline's own tests.

## R5: The route weight

- Evidence: the prototype's `/` route was 200.73 kB of compressed JavaScript: entry 84.06 kB, page chunk 118.87 kB, of which about 79 kB is eventline's checker and catalogue.
- Open: the ceiling (spec Q1).

## R6: The wireframe

- Decision: `<iframe sandbox="" srcDoc>`.
- Rationale: the wireframe is a whole HTML page from model text; an empty sandbox gives it no script, no forms and no same-origin access. Its only links are `#L<n>` fragments inside it.
