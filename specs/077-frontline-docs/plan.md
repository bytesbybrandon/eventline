# Implementation Plan: frontline's docs page

**Branch**: `feat/frontline-docs` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Add `/docs` to the app's frontline build as one lazy page.
Its examples are drawn from the engine's result on `tool-library.dsl` with functions the landing page already has, so the page adds one small pure file and no new engine path.

## Technical Context

**Language and tools**: TypeScript, React 19, Vite 8, react-router; nothing new from npm.

**Testing**: `node --test` for the examples and the CLI comparison; Playwright in the existing `e2e-frontline/` suite.

**Engine**: no change.

## Decisions

1. **Examples come from `frontline-gaps.ts`.** `openGaps` gives the five gaps, `answered` with one example answer gives the text after the fix, and `partOf` gives an element's lines. A new function returns, for a gap, the finding's message, the lines before and the lines after.
2. **The command table is data in one file**, which the page draws and a test compares with `frontline-axi help`, `help <command>` and `rules`. The exit codes are in no output, so the test runs one case for each of 0, 1, 2 and 74; 70 is a bug by definition and cites `bin/cli.mjs`.
3. **The page is lazy**, like the app, so it adds nothing to the landing page. `/docs` then loads the entry (182.97 kB with the landing page and the engine in it) and its own chunk, which leaves about 17 kB. If the page does not fit, its text is trimmed or the landing page becomes lazy as well; the ceiling stays.
4. **Styles are nested under `.docs`**, as the landing page's are under `.landing`, because the pages share one document.
5. **Code lines are plain text** with the mock's red and blue marks and a word for each, so the difference does not depend on colour.

## Files

All under `products/productline/app/` unless noted.

| File | Change |
|---|---|
| `src/pages/FrontlineDocs.tsx` | New: the page's sections |
| `src/components/frontline/docs/Example.tsx` | New: one check's finding, lines before and lines after |
| `src/lib/frontline-docs.ts` | New: the example of a gap, and the commands, flags and exit codes as data |
| `src/styles/frontline-docs.css` | New, from the mock's `docs.css`, nested under `.docs` |
| `test/frontline-docs.test.js` | New: the examples, and the CLI comparison |
| `e2e-frontline/docs.spec.ts` | New: loads, anchors, links, phone widths, axe |
| `src/route-tables/frontline.tsx`, `src/routes.ts` | `/docs`, lazy |
| `src/pages/FrontlineLanding.tsx`, `src/pages/Frontline.tsx` | "Docs" links |
| `vite.config.ts`, `scripts/app-suites.js` (root) | The new files as frontline's only |
| `scripts/check-route-weights.mjs` | `/docs` at 200 kB |
| `products/frontline/README.md`, `PERFORMANCE-STANDARDS.md` | Through docs-steward |

## Risks

- **The page drifts from the CLI.** The comparison test fails when a command, flag or rule changes.
- **The page is too heavy.** Measured first, with a stub, before the text is written.
- **The published CLI and this repository differ later.** The page says which version it describes, read from the package, so a release needs no edit.
