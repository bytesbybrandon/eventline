# archline

Turns an eventline event model and an `.arch` text of architecture choices into an architecture diagram you can trace, the same every time.

## Fastest way to use it

Tell your agent: use `archline`.

```bash
node products/archline/bin/archline.mjs import-eventline products/archline/test/fixtures/twitter-pure.dsl
```

archline is private and not published to npm yet, so there is no `npx` command.
Run its CLI from a clone of the productline repository, after `npm install` at the repository root.
The paths above are from the repository root; the tasks below run from `products/archline/`.

## Common tasks

```bash
# print a new document: the baseline diagram's facts
node bin/archline.mjs baseline > doc.json

# draft a document from an eventline model
node bin/archline.mjs import-eventline test/fixtures/twitter-pure.dsl > doc.json

# replace the document's .arch text, for example to add three zones
node -e "process.stdout.write(JSON.parse(require('fs').readFileSync('doc.json','utf8')).arch + 'zones 3\\n')" > choices.arch
node bin/archline.mjs edit-arch --state doc.json --arch choices.arch > next.json

# print the architecture graph of a document
node bin/archline.mjs view next.json

# run the tests
node --test

# run the static site (serve this folder, then open /site/)
npx -y serve .
```

Every choice is an `.arch` line: style, groupings, units, counts, loads, stores, caches, workflows and the rest.
The language is described in [docs/design/archline-extension.md](docs/design/archline-extension.md).

## Manual install and configuration

- Requires Node.js 22 or later (CI uses Node 24).
- Run `npm install` at the productline repository root; archline depends on `eventline-axi` and `@productline/kernel`, pinned exactly to their registry releases.
- No hosted storage, no auth, and no AI provider or key.
- The static site in `site/` loads the same eventline release from `site/vendor/eventline.js` and the kernel from `site/vendor/kernel.js`.
- The browser app is in `app/` (ADR-0021).
- Documents are saved as facts only, in format 7: `version`, `arch`, the model's `source` text, `positions` and `history`; the draft is translated again on opening, and every other version is refused.
- The CLI exits 1 for a business rejection, 74 for a service failure and 70 for an unexpected error.

## Reference

- Architecture: `docs/architecture/README.md`
- Constitution (principles every change is checked against): `specs/constitution.md`
- The `.arch` language: `docs/design/archline-extension.md`
- Event model (commands and events): `docs/design/EVENT-MODEL.md`
- Performance standards: `PERFORMANCE-STANDARDS.md`
- Feature specs and plans: `specs/`
- ADRs: `docs/adr/README.md`
- Work records from before the engine re-adoption: `STATE.md`, `docs/project/`, `docs/spec/`

## License

MIT. See [LICENSE](./LICENSE).

Exception: the static site ([`site/`](./site/)) is AGPL-3.0-only.
See [its LICENSE](./site/LICENSE).
Exception: the browser app ([`app/`](./app/)) is AGPL-3.0-only.
See [its LICENSE](./app/LICENSE).
`site/vendor/` holds eventline's MIT release bundle and stays MIT.
