# archline

Deterministic architecture diagram state machine connected to eventline.

## Fastest way to use it

Tell your agent: use `archline`.

```bash
node products/archline/bin/archline.mjs baseline
```

Run commands from `products/archline/` in the productline repository, or prefix paths as above.

## Common tasks

```bash
# run tests
node --test

# generate baseline arch model
node bin/archline.mjs baseline

# import an eventline DSL into an arch draft
node bin/archline.mjs import-eventline test/fixtures/twitter-pure.dsl

# apply a requirement event to a saved document
node bin/archline.mjs apply --state doc.json --event architecture-users-grown --params '{"from_rps":20,"to_rps":800}'

# print the architecture graph of a document
node bin/archline.mjs view doc.json

# run local UI (serve repo root)
npx -y serve .
# then open /site/
```

## Manual install and configuration

- Requires Node.js 22 or later (CI uses Node 24).
- No hosted storage, no auth, no AI provider/key in MVP.
- UI is static: serve repo root and open `/site/`.
- Eventline import uses the published `eventline-axi` release, installed from its registry tarball even inside this workspace; the browser loads the same release from `site/vendor/eventline.js`.
- Documents are saved as facts only (format version 5); other versions are refused.

## Reference

- Architecture: `docs/architecture/README.md`
- Constitution (principles every change is checked against): `specs/constitution.md`
- Feature specs and plans: `specs/`
- ADRs: `docs/adr/README.md`
- Design: `docs/design/DESIGN.md`
- Event model: `docs/design/EVENT-MODEL.md`
- Requirements: `docs/spec/REQUIREMENTS.md`
- Work records/state: `STATE.md`, `docs/project/`, `docs/spec/`

## License

MIT. See [LICENSE](./LICENSE).

Exception: the static site ([`site/`](./site/)) is AGPL-3.0-only. See [its LICENSE](./site/LICENSE).
Exception: the browser app ([`app/`](./app/)) is AGPL-3.0-only. See [its LICENSE](./app/LICENSE).
`site/vendor/` holds eventline's MIT release bundle and stays MIT.
