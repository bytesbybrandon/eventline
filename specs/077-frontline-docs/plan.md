# Implementation Plan: frontline's docs page

**Branch**: `feat/frontline-docs` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Decisions

1. **Rule text** comes from `RULES`, which `frontline-axi` already exports and the frontline build already carries.
2. **Examples** come from `openGaps`, `answered` and `EXAMPLE_ANSWERS` in `src/lib/frontline-gaps.ts`, which the landing page uses. One new pure function returns a gap's finding, its line before and its line after. The suggested screen's example is the model's `ReportDamageScreen` and the line the engine prints for it.
3. **CLI help** is captured by `vite.config.ts`, in frontline's mode only: it runs `frontline-axi help` and `--version` and passes the text to the page with Vite's `define`. The page then carries no typed copy of a command.
4. **The page is lazy**, and its styles are nested under `.docs`, because frontline's pages share one document.
5. **The marks on code lines** have a word as well as a colour.
6. **The front page's icon** is one more entry in the pages build's copy list. `npm run dev` serves it from the same source folder.

No dependency is added.

## Route weight

Measured with a stub page that had the real imports, the mock's styles and 8 kB of text: `/docs` 184.15 kB, `/` 183.11 kB, `/app` 189.05 kB.
The stub's text repeats itself, so it compresses better than real text will; expect `/docs` at 185 to 190 kB, against the ceiling of 200 kB.
If it does not fit, the text is trimmed; the ceiling stays.
In that same run archline's and productline's builds were byte for byte the builds of `main`.

## Files

Under `products/productline/app/` unless noted.

| File | Change |
|---|---|
| `src/pages/FrontlineDocs.tsx` | New: the page |
| `src/components/frontline/docs/Example.tsx` | New: one finding with its lines before and after |
| `src/lib/frontline-docs.ts`, `test/frontline-docs.test.js` | New: the example of a gap, and the tests of the examples and notes |
| `src/styles/frontline-docs.css` | New, from the mock's `docs.css` |
| `e2e-frontline/docs.spec.ts` | New: load, reload, anchors, links, phone widths, axe |
| `src/route-tables/frontline.tsx`, `src/routes.ts` | `/docs`, lazy |
| `src/pages/FrontlineLanding.tsx`, `src/pages/Frontline.tsx` | "Docs" links |
| `vite.config.ts`, `scripts/app-suites.js` (root) | The captured help; the new files as frontline's only |
| `scripts/check-route-weights.mjs` | `/docs` at 200 kB |
| `products/frontline/test/readme.test.js` | New: the README's commands, check titles and annotation examples against the CLI and the engine |
| `products/frontline/README.md`, `PERFORMANCE-STANDARDS.md` | Through docs-steward |
| `pages/index.html`, `scripts/build-pages.js`, `scripts/dev.mjs`, `test/build-pages.test.js` (root) | The front page's icon, its own commit |

## Risk

The site is built from `main`, so between a CLI change and its release the page can be ahead of npm.
The page names the version it was built from; a CLI change that must not show early waits for its release.
