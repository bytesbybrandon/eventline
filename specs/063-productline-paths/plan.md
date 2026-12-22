# Implementation Plan: Move the site and every reference for the productline repository name

**Branch**: `chore/productline-paths` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

`pages.json` gains `site: "/productline/"` and `root` becomes `/productline/eventline/`.
Everything that already reads `root` (the docs base, the docs header and hub links, the app links in the docs, the sync script and the tests) moves with it.
`scripts/build-pages.js` copies `pages/index.html` to the artifact top, the eventline site under `root` minus `site` (`eventline/`), and the docs under `eventline/docs/`, and refuses when `root` is not below `site`.
`scripts/a11y.js` mounts the artifact at `site`.
The literal full addresses and the repository name are replaced in place, `site/eventline.js` is rebuilt and the guarantee goldens are regenerated.
A new test in `test/` fails on the old address, the old repository name and bare `/eventline/` root paths outside the historical records.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22; Astro Starlight for the docs site.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (`test/pages-root.test.js`, the new `test/old-address.test.js` and `test/build-pages.test.js`, `products/eventline/test/site.test.js`, `products/eventline/test/docs-site.test.js`, the guarantee goldens), `node scripts/a11y.js`, and a Playwright check and link crawl run by hand over the served artifact.
**Target Platform**: GitHub Pages project site.
**Performance Goals**: no P0 function changes; the bundle grows by the longer rule link base only.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; the disclosure check is unchanged.
**Scale/Scope**: about 25 files, mostly one-line replacements.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/rules/index.js` keeps a literal string; no I/O added | pass |
| II. Model is the source of truth | no diagram change | pass |
| III. One implementation | site rebuilt with `build-site.js` | pass |
| IV. Performance | no P0 change; bundles stay under 62,500 and 5,000 bytes gzip | pass |
| V. Generated docs | goldens and bundle regenerated, not hand-edited | pass |
| VI. Verified changes | tests, site build, a11y, browser check, crawl | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/063-productline-paths/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── tasks.md
└── checklists/paths.md
```

### Source Code (repository root)

```text
pages.json                      # site and root
pages/index.html                # new products page
scripts/build-pages.js          # layout derived from pages.json
scripts/a11y.js                 # serves the artifact at site
test/pages-root.test.js         # guards site and root
test/old-address.test.js        # new: no old address or repository name
test/build-pages.test.js        # new: layout, refusal, products page
.github/workflows/pages.yml, ci.yml, publish.yml
docs-site/astro.config.mjs, docs-site/scripts/sync-docs.mjs
products/eventline/{package.json,README.md,docs/ARCHITECTURE.md,lib/rules/index.js}
products/eventline/site/{index.html,robots.txt,sitemap.xml,eventline.js}
products/eventline/test/{site.test.js,docs-site.test.js,fixtures/guarantee/*.json}
packages/kernel/{package.json,README.md}
README.md, CONTRIBUTING.md
```

**Structure Decision**: no new module; one new static page and two new root tests.

## Complexity Tracking

None.
