# productline agent instructions

This repository holds the productline products as one npm workspace: eventline (`products/eventline`), a public, MIT-licensed notation for event models with the `eventline-axi` CLI that checks and draws them and the site and docs that teach both; archline (`products/archline`), which turns an eventline model into an architecture; and the shared `@productline/kernel` (`packages/kernel`).
Follow the owner's global agent instructions; this file adds only what is specific to this repository.

## Rules

- `main` accepts changes only through pull requests.
- The library path from `products/eventline/lib/index.js` stays pure: no file system or network access, because it is bundled for the browser as `products/eventline/site/eventline.js`.
  Only the CLI side (`lib/commands/`, `lib/folder.js` in `products/eventline/`) may touch files.
- A diagram draws only what the model states; see the "One rule" section of [ARCHITECTURE.md](products/eventline/docs/ARCHITECTURE.md).
- The disclosure check in `.github/workflows/ci.yml` scans the site, the docs site and the npm package.
  Never remove it or make it optional.
- Docs use one sentence per line and no em dashes.

## archline

- Work on archline happens in `products/archline/`. Its own rules come first: `products/archline/specs/constitution.md`, the layer rules in `products/archline/docs/guardrails/ARCHITECTURE.md` (enforced by `products/archline/test/dependencies.test.js`), and `products/archline/PERFORMANCE-STANDARDS.md`.
- archline's specs, ADRs and specflow runs live inside the package: `products/archline/specs/` and `products/archline/docs/adr/`, not the repository's `specs/`.
- Behavior is pinned by recorded scenarios in `products/archline/test/golden/`; a change to a recording lists each difference in its pull request.
- archline's app and productline's app are two builds of `products/productline/app/`, published with eventline: `scripts/build-pages.js` copies them to the `archline` and `productline` folders from `pages.json`, and `pages.yml` and `ci.yml` build them first.
  A new route goes in `products/productline/app/src/routes.ts`, in `ROUTES` for archline's build or `PRODUCTLINE_ROUTES` for productline's, so the build writes its copy of `index.html` and the route returns 200 on GitHub Pages.
- Products share code only through package names; `test/product-boundaries.test.js` fails if a package imports another package's files by path, or the kernel imports a product.

## Load context by task

| When you | Read first |
|---|---|
| Change the language or the parser | [LANGUAGE.md](products/eventline/docs/LANGUAGE.md), [ARCHITECTURE.md](products/eventline/docs/ARCHITECTURE.md) |
| Add or change a validation rule | `products/eventline/lib/rules/catalogue.js`, then run `node products/eventline/scripts/build-rules-doc.js` |
| Change a function in `lib/parser.js`, `lib/rules/` or `lib/diagram/` of `products/eventline/` | [PERFORMANCE-STANDARDS.md](products/eventline/PERFORMANCE-STANDARDS.md) |
| Change code in `products/frontline/` or `products/productline/` | its PERFORMANCE-STANDARDS.md: [frontline](products/frontline/PERFORMANCE-STANDARDS.md), [the app](products/productline/app/PERFORMANCE-STANDARDS.md) or [the project store](products/productline/PERFORMANCE-STANDARDS.md) |
| Change a CLI command | [EVENTLINE-AXI.md](products/eventline/EVENTLINE-AXI.md) |
| Add a file to `products/eventline/docs/` | [ARCHITECTURE.md](products/eventline/docs/ARCHITECTURE.md) (it needs a docs site page entry) |
| Anything else | [CONTRIBUTING.md](CONTRIBUTING.md) |

## Verify the affected scope

- `npm test` from the root. CI runs it on every pull request.
- After changing an example, the diagram code or anything in `products/eventline/lib/`: `node products/eventline/scripts/build-site.js`. The site tests fail if you forget.
- After changing a P0 function: `node products/eventline/scripts/bench.js` before and after, and put both tables in the PR.
- After changing docs: run the `docs-steward` skill in maintain mode to refresh `.documentation/project.json`.
