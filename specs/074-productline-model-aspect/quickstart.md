# Quickstart: The Model aspect, first slice

From the worktree root, after `npm ci`.

1. `npm test`: eventline's tests of the kept files, productline's store and contract tests with the new duplicate rule, and the app's pure module tests (highlighter against `playground.js`, parse cache, status text) pass.
2. In `products/productline/app`: `npm run lint`, `npm run typecheck`, then `npm run build`; the route weight check prints productline `/` under 285 kB and archline's three routes unchanged; the module graph check passes.
3. `npm run e2e:productline`: every scenario of the spec passes, including the timing specs of SC-002 and SC-003 and the header fit at 320, 390, 768 and 1024 px.
4. `npm run e2e`: archline's suite passes with no file under `e2e/visual/references/` changed.
5. `npm run dev` at the root, open the productline app: type `sy` and see `system` offered; Ctrl+Space; Enter after `{`; Format; a half line shows its error and line in the status line and a mark.
6. Walk [parity.md](parity.md) in eventline's app and in productline's on the same saved models, and fill both walk columns.
