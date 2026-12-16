# Contributing

Thanks for helping improve eventline.

## Scope

eventline is a notation for event models, a CLI that checks and draws them, and the documentation that teaches both.
Contributions should stay focused on clarity, correctness and examples.

## Workflow

1. Fork the repo or branch from `main`.
2. Make one focused change.
3. Run `npm test`.
4. Update the docs and examples when syntax or behavior changes.
5. Open a pull request. `main` accepts changes through pull requests only.

## Standards

- Prefer concrete examples over abstract prose.
- Keep the examples in `products/eventline/examples/` valid: `npx eventline-axi validate products/eventline/examples/<file>` should report no errors.
- Keep the README, `docs/LANGUAGE.md` and `docs/EXAMPLES.md` in `products/eventline/` consistent with the examples they quote.
- After changing an example, the diagram code or anything in `products/eventline/lib/`, run `node products/eventline/scripts/build-site.js`. The site tests fail if you forget.
- A new statement keyword goes in `products/eventline/lib/keywords.js` only, with its parser support. `node products/eventline/scripts/build-site.js` writes it into the editor highlighter in `products/eventline/site/playground.js`, and the docs grammar and editor completion read the list directly.
- A new validation rule needs an entry in `products/eventline/lib/rules/catalogue.js` and a test. Then run `node products/eventline/scripts/build-rules-doc.js`; the tests fail if `products/eventline/docs/RULES.md` is stale.
- Write documentation with one sentence per line.
- Building the docs site in `docs-site/` needs Node 22.23.4 or newer, the minimum its astro version states; the tests and the CLI do not need it.
- Keep local machine paths, secrets and session artifacts out of the repo.
- A new file in `products/eventline/docs/` also needs a page entry for the docs site; see [ARCHITECTURE.md](./products/eventline/docs/ARCHITECTURE.md). The tests tell you what is missing.

## Where things are

[ARCHITECTURE.md](./products/eventline/docs/ARCHITECTURE.md) maps the code.
[docs/README.md](./products/eventline/docs/README.md) maps the documentation.

## Releases

Each package publishes to npm on its own tag, `<npm name>@<version>`.
1. Bump `version` in the package's `package.json` in a pull request and merge it.
2. Push the tag from `main`, for example `git tag eventline-axi@1.22.0 && git push origin eventline-axi@1.22.0`.
3. `.github/workflows/publish.yml` checks that the tag matches the version, tests that package and publishes it.

A version with a hyphen, such as `1.22.0-rc.0`, publishes under the `next` dist-tag.
Plain version tags such as `1.22.0` no longer publish.

## Pull requests

Include a short summary of what changed, why, and which examples or docs you updated.
