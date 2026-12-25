# archline

Turns an eventline event model and an `.arch` text of architecture choices into an architecture diagram you can trace, the same every time.

## Fastest way to use it

Open the app at https://bytesbybrandon.github.io/productline/archline/.

Or tell your agent: use `archline-axi`.

```bash
npx -y archline-axi rules
npx -y archline-axi shop.dsl
```

The second line reads `shop.dsl` and, when there is one, its `shop.arch` sidecar from the current folder.
In a clone of the productline repository, run `npm install` at the repository root; `node products/archline/bin/archline-axi.mjs` is then the same CLI, and the tasks below run from `products/archline/`.
Every command, flag and exit code is in [ARCHLINE-AXI.md](ARCHLINE-AXI.md).

## Common tasks

```bash
# the home view of a model and its .arch sidecar: style, counts and what to run next
node bin/archline-axi.mjs test/fixtures/cli/billing.dsl

# start a model's .arch sidecar, then check it against the model
node bin/archline-axi.mjs draft test/fixtures/twitter-pure.dsl > twitter.arch
node bin/archline-axi.mjs check test/fixtures/cli/billing.dsl

# the architecture graph and its headline numbers
node bin/archline-axi.mjs graph test/fixtures/cli/billing.dsl
node bin/archline-axi.mjs metrics test/fixtures/cli/billing.dsl

# write the document the browser app opens
node bin/archline-axi.mjs export test/fixtures/cli/billing.dsl -o billing.json

# run the tests
node --test

# run the browser app (Vite prints its address)
npm run dev -w productline-app
```

Every choice is an `.arch` line: style, groupings, units, counts, loads, stores, caches, workflows and the rest.
Give an element an eventline `@id` and name it `#id` in `.arch` lines: renaming it in eventline then keeps its box, its position and its lines.
The language is described in [docs/design/archline-extension.md](docs/design/archline-extension.md).

## Manual install and configuration

- Requires Node.js 22 or later (CI tests on Node 22.24.0).
- `npx -y archline-axi` needs nothing installed; to work on archline, run `npm install` at the productline repository root.
- archline depends on `eventline-axi` and `@productline/kernel`, pinned exactly to their registry releases.
- No hosted storage, no auth, and no AI provider or key.
- The browser app is in `app/` (ADR-0021).
- Documents are saved as facts only, in format 7: `version`, `arch`, the model's `source` text, `positions` and `history`; the draft is translated again on opening, and every other version is refused.
- archline-axi exits 1 for a business rejection, 2 for a bad command line, 74 for a file it cannot read or write and 70 for an unexpected error.

## Reference

- Architecture: `docs/architecture/README.md`
- The CLI: `ARCHLINE-AXI.md`
- Constitution (principles every change is checked against): `specs/constitution.md`
- The `.arch` language: `docs/design/archline-extension.md`
- Event model (commands and events): `docs/design/EVENT-MODEL.md`
- Performance standards: `PERFORMANCE-STANDARDS.md`
- Feature specs and plans: `specs/`
- ADRs: `docs/adr/README.md`
- Work records from before the engine re-adoption: `STATE.md`, `docs/project/`, `docs/spec/`

## License

MIT. See [LICENSE](./LICENSE).

Exception: the browser app, now in [`products/productline/app/`](../productline/app/), is AGPL-3.0-only.
See [its LICENSE](../productline/app/LICENSE).