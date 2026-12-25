# ADR-0021: archline's browser app lives in app/, on Dyad's stack

Status: accepted (2026-12-23), done 2026-12-24 (spec 010 phase 5 removed `site/` with its vendored bundles; phase 6 published the app at https://bytesbybrandon.github.io/productline/archline/); amended 2026-12-25 (spec 013, ADR-0024: the engine package is renamed `archline-axi`, which the app imports instead of `archline`)

Moved 2026-12-25 ([spec 071](../../../../specs/071-productline-app-shell/spec.md)): the app is now the package `productline-app` in `products/productline/app/`, where it grows into productline's app and still builds archline's app at the same address.
Relicensed 2026-12-25 (owner decision): the app is now FSL-1.1-MIT instead of AGPL-3.0-only, and the engine stays MIT.
Apart from the license, the decision below is unchanged.

Spec: [specs/010-archline-ui](../../specs/010-archline-ui/spec.md)

## Context

The Dyad workbench at `e073b39` is the final design target for archline's landing page, workspace and docs (spec 010, issue #232).
The stopgap `site/` is plain JavaScript with a vendored eventline bundle and cannot carry that design.
archline's engine is MIT, and productline keeps its browser apps AGPL-3.0-only, as eventline does in `site/app/`.

## Decision

- The app is the private workspace package `archline-app` in `products/archline/app/`, licensed AGPL-3.0-only with its own `LICENSE`; the engine package stays MIT, and its `files` list leaves `app/` out.
- The stack is Dyad's: React, Vite, Tailwind CSS, shadcn/ui and TypeScript, installed with npm into the root lockfile.
- The app reaches the engine only through the package name `archline`, and only from `src/lib/archline.ts` and `src/lib/engine.ts`; views reach the engine and storage through hooks.
  ESLint and `test/dependencies.test.js` enforce it, and the app keeps TypeScript declarations for `archline` until the engine ships its own.
- The app injects the clock, the ids, browser storage through `webDocumentStore` and the eventline parser from `eventline-axi`, pinned exactly as the engine pins it.
- The app is served at the `archline` path of `pages.json` with `BrowserRouter`, because share links use the fragment; the build writes a copy of `index.html` for each known route, since GitHub Pages has no fallback.
- IBM Plex Sans, IBM Plex Mono and Archivo are served from the app's own files with their OFL licenses, so the app makes no request to another host.

## Consequences

- The app's UI packages are not runtime dependencies of the engine (constitution, Additional Constraints).
- The app is not in the published Pages tree until spec 010 phase 6, and `site/` stays until phase 5.
- CI runs the app's lint, types, build and Playwright suite in its own job.
