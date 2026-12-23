# Implementation Plan: The archline UI, built from the Dyad design

**Branch**: `feat/archline-ui-232` (spec); one branch per phase, named `feat/archline-ui-<phase>-232` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

Bring Dyad's app at `e073b39` into `products/archline/app/` in six pull requests, each green on its own.
The first sets up the package and the engine seam, the next two bring the workspace and then the site, the fourth adds the pixel checks, the fifth retires `site/`, and the sixth publishes.
Every phase starts after #226's engine phases (spec 009 phases 0 to 5) are merged on `main`, and reads the engine only through the package `archline`.

## Technical Context

**Language/Version**: TypeScript (strict, as Dyad's `tsconfig.app.json`) and React 19 for the app; the engine stays plain ES modules on Node 22 or later.
**Build**: Vite 8 with `@vitejs/plugin-react-swc`, Tailwind CSS 3.4, shadcn/ui components copied as Dyad has them, react-router-dom 6; the versions Dyad's `package.json` names, installed with npm into the root lockfile.
**Engine**: `archline` (workspace package `products/archline`, entry `src/index.js`), with `eventline-axi` at archline's exact pin and `@productline/kernel` through the engine.
**Testing**: `@playwright/test` with the bundled Chromium against `vite preview` serving the production build at the archline path; `@axe-core/playwright` for the accessibility spec; `scripts/a11y.js` on the assembled Pages tree; Node's test runner for the repository and archline checks.
**Performance**: the engine's budgets in `PERFORMANCE-STANDARDS.md` are unchanged; the app adds a measured, reported figure of compressed JavaScript per route (SC-007).

## Constitution Check

| Principle | Result |
|---|---|
| I. Pure Decision Core | Pass: no engine file changes; the app is a composition root that injects the clock, ids, storage and parser. |
| II. Facts In, View Derived | Pass: the app saves only the document, through `webDocumentStore`; everything drawn comes from `project` and `metrics`. |
| III. Dependencies Point Inward | Pass after amendment: `app/` replaces `site/` as a composition root that imports the entry only (FR-003, SC-005). |
| IV. Typed Errors | Pass: the app shows each error's `message`; Dyad's error screen and `reportError` handle unexpected throws at the root. |
| V. Behavior Pinned by Scenarios | Pass: goldens unchanged; UI behavior is pinned by the carried end-to-end specs and the visual references. |
| VI. eventline States, archline Adds | Pass after amendment: the app bundles `eventline-axi` at archline's exact pin instead of a vendored copy, checked by a test (FR-006). |

The amendment of III, VI and Additional Constraints lands in phase 5, when `site/` goes.

## Decisions taken in this plan (reversible, to confirm with the owner)

1. The app is its own workspace package in `products/archline/app/`, named `archline-app`, so the engine package stays MIT and separate, like eventline's `site/app/`.
2. `BrowserRouter` with a copy of `index.html` per known route, not `HashRouter` (it would collide with the `#m=` share fragment) and not a `404.html` redirect (a project site has one shared `404.html`, and `scripts/a11y.js` would never see the routes).
3. Fonts are self-hosted, which also makes the pixel checks deterministic.
4. The app keeps its own TypeScript declarations for `archline` until the engine ships some.
5. Dyad's `retranslate` is not carried over: spec 009 (FR-021) opens text-only share links in the engine's decoder, with the parser the app injects.
6. Dyad's test that a version 4 link from before `/app` still opens is dropped (no back-compat).
7. Pixel tolerance is 0 differing pixels at Playwright's default per-pixel threshold; any mask or tolerance is listed with its reason.
8. Unknown paths below the archline address get GitHub Pages' default 404; a shared `404.html` is out of scope.

## Phases (one pull request each)

### Phase 1: Package and engine seam

Blocked by: spec 009 phases 0 to 5 merged (#226 closed).

- `products/archline/app/`: `package.json` (private, `archline-app`, `AGPL-3.0-only`, scripts `dev`, `build`, `preview`, `lint`, `typecheck`, `e2e`, no `test`), `LICENSE` (AGPL-3.0-only, the text eventline's `site/app/LICENSE` has), `index.html` (no Google Fonts links), `vite.config.ts`, `tsconfig*.json`, `tailwind.config.ts`, `postcss.config.js`, `components.json`, `eslint.config.js` (Dyad's rules, with the engine rule naming `archline`), `playwright.config.ts`.
- Root `package.json` workspaces gain `products/archline/app`; `products/archline/package.json` gains `exports` and `files` if #226 did not add them, and its `test` script becomes `node --test test/`.
- `app/src/lib/archline.ts` and `app/src/lib/engine.ts` from Dyad, importing `archline`; `app/src/types/archline.d.ts` adapted from Dyad's declarations to the merged engine; `RULES` from the entry point.
- `app/src/lib/persistence.ts` from Dyad, saving and loading through `webDocumentStore(() => localStorage)` (FR-007).
- `app/src/routes.ts`: the route list; `App.tsx` with `BrowserRouter` and `basename` from `import.meta.env.BASE_URL`; a Vite plugin in `vite.config.ts` that writes `app/index.html` and `docs/<slug>/index.html` from the same list.
- `pages.json` gains `"archline": "/productline/archline/"`; `vite.config.ts` and `playwright.config.ts` read it; `test/pages-root.test.js` checks the new key.
- `app/public/fonts/`: IBM Plex Sans, IBM Plex Mono and Archivo `woff2` files with their OFL texts, and `@font-face` rules in `app/src/styles/theme.css`.
- `main.tsx`, `ErrorBoundary.tsx`, `report-error.ts`, `SkipLink.tsx`, `NotFound.tsx`, `theme.css`, `globals.css` and the shadcn/ui components these import.
- Checks: `test/dependencies.test.js` gains the `app/src` rule (FR-003, SC-005); `test/ports.test.js` gains the app wiring check beside the site one; a test that the app's `eventline-axi` pin equals archline's (FR-006).
- CI: a job `archline app` in `ci.yml` (`npm ci`, install Chromium, `lint`, `typecheck`, `build`, `e2e`); `products/archline/app` added to the disclosure `packages`.
- End-to-end: `error-screen.spec.ts` and a smoke spec (each route renders under the base path; SC-006 request log).
- Docs: the new ADR (FR-022); `products/archline/README.md` License section (FR-002).

### Phase 2: The workspace

Blocked by: phase 1.

- `app/src/pages/Index.tsx`, `app/src/components/archline/*`, `app/src/hooks/*` (except what phase 3 needs alone), `app/src/lib/{layout,share-link,traffic,utils}.ts`, `app/src/examples/*.dsl` (archline's `test/fixtures` copies of twitter-pure, rate-limiter and payment-webhook as #226 leaves them).
- The 25 workspace specs and the workspace tests of `accessibility.spec.ts` (table below).
- Each assertion changed by a #226 decision is listed in the pull request with that decision.

### Phase 3: The landing page and the docs

Blocked by: phase 2 (the landing and docs open designs in the workspace).

- `app/src/pages/{Landing,Docs}.tsx`, `app/src/components/{site,docs}/*`, `app/src/docs/*`, the landing's `.dsl` systems.
- `site.spec.ts` and the site tests of `accessibility.spec.ts`.
- `app/DESIGN.md`, `app/PRODUCT.md`, `app/design-binding.json`, `app/docs/design-gaps.md` (FR-014), with the FE-22, FE-28 and page-size gaps.
- Rewrite eventline links to the productline address (FR-012).

### Phase 4: Pixel checks against Dyad

Blocked by: phase 3.

- `app/e2e/visual/capture-dyad.mjs`: given the path of a Dyad checkout at `e073b39`, builds it, serves it, and captures every scene below in the pinned `mcr.microsoft.com/playwright` image (the version of `@playwright/test` in the lockfile), answering Google Fonts requests with `app/public/fonts` and emulating reduced motion and a fixed clock.
- `app/e2e/visual/references/*.png`, committed, and `app/e2e/visual.spec.ts`, which captures the same scenes in the same image and compares with 0 differing pixels outside listed masks.
- The CI job runs the visual spec in that container image.
- Visual defects found are fixed in the app; differences caused by #226 decisions are masked and listed.

### Phase 5: Retire `site/`

Blocked by: phase 4.

- Remove `products/archline/site/` (with spec 009's `site/vendor/kernel.js` and `site/LICENSE`), `test/vendor.test.js`, and `scripts/build-site.js` with its rebuild test if only `site/` uses them; drop the site wiring check from `test/ports.test.js` and the `site` layer from `test/dependencies.test.js`; drop `site` from `measure` paths and tiers.
- Amend constitution III, VI and Additional Constraints (minor version); update the FRONTEND and TEST-STRATEGY guardrails, `docs/architecture/README.md` and the README's run instructions.
- Run `docs-steward maintain`.

### Phase 6: Publish

Blocked by: phase 5 and the owner's go-live approval.

- `scripts/build-pages.js` layout gains `['products/archline/app/dist', <archline folder>]`; `test/build-pages.test.js` covers it and the products page's two entries.
- `pages.yml` and `ci.yml` build the app before `node scripts/build-pages.js`.
- `pages/index.html` lists archline with a one-line description.
- `AGENTS.md` replaces the "not in `build-pages.js`" rule; `docs/guardrails/RELEASE.md` records the go-live.
- Run `open-source-readiness` and the disclosure review; attach both, and the `scripts/a11y.js` output, to the pull request.

## End-to-end parity table (FR-016)

| Dyad spec | Outcome | Phase | Reason |
|---|---|---|---|
| `accessibility.spec.ts` | changed | 2, 3 | paths under the archline base; split by screen |
| `arch-text.spec.ts` | carried | 2 | |
| `availability.spec.ts` | carried | 2 | |
| `cdn.spec.ts` | carried | 2 | |
| `data-stores.spec.ts` | carried | 2 | may change with "a unit's services keep their own stores" (#226) |
| `edge-direction.spec.ts` | carried | 2 | may change with "arrows into a read model are `project`" (#226) |
| `error-screen.spec.ts` | carried | 1 | |
| `failure-handling.spec.ts` | carried | 2 | |
| `id-references.spec.ts` | carried | 2 | |
| `import-and-trace.spec.ts` | carried | 2 | may change with "same name in two contexts" (#226) |
| `microservices.spec.ts` | carried | 2 | may change with "event-driven microservices always have a bus" (#226) |
| `minimap.spec.ts` | carried | 2 | |
| `mouse-pan.spec.ts` | carried | 2 | |
| `operation-load.spec.ts` | carried | 2 | |
| `outbox-relay.spec.ts` | carried | 2 | may change with the event bus decision (#226) |
| `read-latency.spec.ts` | carried | 2 | |
| `save-and-share.spec.ts` | changed | 2 | storage through `webDocumentStore`; version from `DOC_VERSION` |
| `serverless.spec.ts` | carried | 2 | |
| `service-groupings.spec.ts` | carried | 2 | may change with "a unit's services keep their own stores" (#226) |
| `service-scaling.spec.ts` | carried | 2 | |
| `site.spec.ts` | changed | 3 | the version 4 link from before `/app` is dropped (no back-compat) |
| `source-rules.spec.ts` | dropped | 1 | runs lint from Dyad's Tests panel; CI runs `lint` |
| `style-after-import.spec.ts` | carried | 2 | |
| `style-and-reset.spec.ts` | carried | 2 | |
| `tenancy.spec.ts` | carried | 2 | |
| `timeline.spec.ts` | carried | 2 | |
| `touch-gestures.spec.ts` | carried | 2 | |
| `traffic-animation.spec.ts` | carried | 2 | |
| `workflows.spec.ts` | carried | 2 | |

"Carried" means the spec is copied with only the base path changed; "may change" names the #226 decision that could alter an assertion, to be listed if it does.

## Scenes for the pixel checks (FR-018)

Each scene is captured at 1440 by 900 and at 390 by 844.

| Scene | Route and state |
|---|---|
| Landing, settled | `/` after the opening finishes |
| Landing, zone demand | `/` with "survive losing a zone" pressed |
| Docs, each page | `/docs/<slug>` for the five slugs |
| Not found | `/nowhere` |
| Workspace, baseline | `/app` on a first visit |
| Workspace, twitter-pure | `/app` with twitter-pure imported, Microservices chosen |
| Workspace, each panel | the twitter-pure state with each of the eight tabs open |
| Statements flyout | the Arch tab with the statement list open |
| Share dialog | the share dialog open |
| Error screen | the error screen, as `error-screen.spec.ts` triggers it |

Scenes that draw twitter-pure in Microservices are the ones #226's decisions can change; their masks, if any, are listed in phase 4's pull request.

## Owner questions

1. **Go-live (phase 6)**: `docs/guardrails/RELEASE.md` requires owner go-live approval before any public release.
   Recommendation: phases 1 to 5 merge on green as usual, and phase 6 merges only after you say "go live" on its pull request, with the readiness, disclosure and accessibility reports attached.
2. **Where to capture the Dyad references (phase 4), only if Docker cannot run the Playwright image on this machine**: the fallback is a manual CI job that checks out the private `bytesbybrandon/archline-dyad` with a read-only token you add as a secret.
   Recommendation: try Docker locally first; ask only if it fails.

## Estimate (agent wall-clock to PR-ready; CI about 8 to 12 minutes per run with Playwright)

| Phase | p50 | p90 | Main risk |
|---|---|---|---|
| 1 | 2 h | 4 h | npm resolving the nested workspace and Vite bundling the CommonJS kernel and parser |
| 2 | 3 h | 6 h | #226's engine differing from Dyad's in ways that break many workspace assertions |
| 3 | 1.5 h | 3 h | the landing's live drawing depending on engine output |
| 4 | 2.5 h | 6 h | rendering determinism between the Dyad and archline builds |
| 5 | 1 h | 2 h | churn in tests and docs that name `site/` |
| 6 | 1.5 h | 3 h | findings from the readiness, disclosure or accessibility checks on the public tree |

Total about 11.5 h p50 and 24 h p90, plus the wait for #226 and one owner touch-point (go-live), two if the capture needs the token.
