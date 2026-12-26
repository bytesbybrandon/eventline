# Feature Specification: The archline UI, built from the Dyad design

**Feature Directory**: `specs/010-archline-ui`

**Created**: 2026-12-23

**Status**: Draft for independent review (owner delegated approval to the reviewer)

**Input**: Issue #232 (https://github.com/bytesbybrandon/productline/issues/232): "Build the archline UI from the Dyad design guidance", plus publishing it at https://bytesbybrandon.github.io/productline/archline/.

## Summary

archline gets its own browser app: the landing page, the workspace and the docs that the Dyad workbench designed.
The app replaces the stopgap `site/` and is published on GitHub Pages next to eventline.
It is built with Dyad's stack (React, Vite, Tailwind CSS, shadcn/ui, TypeScript) and reuses Dyad's UI code where it fits archline's guardrails.
It calls archline's engine only through `products/archline/src/index.js`, and never uses Dyad's `src/engine/`.

## Owner decisions

Decisions 1 to 8 were taken on 2026-12-22 and decision 9 on 2026-12-23; decision 10 is the coordinator's, of 2026-12-24, reversible, and the owner was told.

1. The stack is Dyad's: React, Vite, Tailwind CSS, shadcn/ui and TypeScript.
2. The Dyad workbench at `C:/Users/brand/dyad-apps/archline` (`bytesbybrandon/archline-dyad`, HEAD `e073b39`) is frozen and is the final design target for the landing, app and docs screens.
3. Dyad is UI and UX guidance; its code may be reused where it fits `docs/guardrails/FRONTEND.md` and `docs/guardrails/ARCHITECTURE.md`.
4. Dyad's engine (`src/engine/`) is not used; the UI calls archline's engine through `src/index.js` only.
5. The in-browser app is AGPL-3.0-only and the engine stays MIT, shaped like `products/eventline` (MIT package, AGPL-3.0-only `site/app/` with its own `LICENSE`, and a License exception line in the README).
   Note 2026-12-25: the owner changed this license to FSL-1.1-MIT (Functional Source License 1.1, MIT future license); the line above is history.
6. The engine is re-adopted from Dyad in parallel (spec 009, issue #226); this UI depends on it and lands after the engine phases.
7. Running the engine in the browser is allowed for archline: every productline product is open source, and the browser core is fine (owner memory "productline open source").
8. Go-live is approved: the owner said "keep going until we're deployed" on 2026-12-22, which is the go-live approval `docs/guardrails/RELEASE.md` requires for the publishing pull request (FR-023).
9. Issue #234 (run the Dyad workbench on archline's engine) was closed on 2026-12-23 as superseded, because Dyad is frozen at `e073b39` as the design target.
10. archline's engine draws some diagrams differently from Dyad on purpose (spec 009 Appendix B: the bus rules, units keeping their members, no feed for an unrecorded event or an unfed read model, no relay for a store nobody writes, and N3), so the pixel checks compare everything outside the diagram canvas with Dyad and the diagram canvas with archline's own references (FR-018, SC-003).

## Dependency on spec 009 (issue #226)

Spec 009 was absent when this spec was started and appeared as a draft on 2026-12-23 at `C:/Users/brand/Desktop/Ideas/pl-226/products/archline/specs/009-dyad-engine/` (still under its own review).
This spec states the engine contract the UI needs, taken from Dyad's `ENGINE-CHANGES.md` (section "What this app needs") and the re-export list in Dyad's `src/lib/archline.ts`, and aligned with spec 009's FR-007 (exports), FR-020 (pins), FR-021 and User Story 5 (format 7, text-only share links) and FR-024 (package fields).
Spec 009 owns the engine; if its merged result misses any item below, the gap goes back to #226 (or a follow-up engine issue), not into the app.
Every phase of this spec starts only after #226's engine phases (spec 009 phases 0 to 4, PRs #258 to #265) are merged on `main`; spec 009 phase 5 changes docs only.

### Engine contract the UI depends on

The app imports these names from the package `archline`, whose entry is `src/index.js`:

- Commands and views: `createArchline` (with every method the reused views call, as declared in Dyad's `src/types/archline-engine.d.ts`), `movePosition`, `clearPositions`, `project`, `metrics`.
- Ports and storage: `systemClock`, `uuidv7Ids`, `webDocumentStore`, `encodeDocument`, `decodeDocument`, `encodeShare` (which takes the in-memory document and encodes it through `encodeDocument`, as archline's codec does today), `decodeShare`, `DOC_VERSION`, with the eventline parser injected wherever a decoder translates the saved source text again (spec 009 User Story 5): `decodeDocument(text, { parse })`, `decodeShare(hash, { parse })` and `webDocumentStore(getStorage, { parse })`.
  A saved document is `{ version, arch, source, positions, history }` (ADR-0020); the decoded in-memory document still has `draft`, and a document with a model but no parser is a `parser-unavailable` ServiceError.
- eventline import: `importEventlineDsl`, with the parser injected by the app.
- The `.arch` text: `parseArch`, `archReferences`, `DEFAULT_ARCH`, and `RULES` exported from the entry point (Dyad imports it from `arch/rules.js` today).
- Vocabulary and limits: `MODES`, `PERSISTENCES`, `TOPOLOGIES`, `MAX_INSTANCES`, `STORE_KINDS`, `CACHE_ENGINES`, `MAX_REPLICAS`, `RELAYS`, `readModelsOf`, `CONSISTENCIES`, `DEFAULT_LOAD`, `INSTANCE_RPS`, `GATEWAY_CAPACITY`, `READ_NODE_RPS`, `CDN_HIT`, `MAX_ZONES`, `TENANCIES`, `FALLBACKS`, `failureOf`, `WORKFLOW_STYLES`.
- Package shape: `products/archline/package.json` has `"exports": { ".": "./src/index.js" }` and a `files` list (spec 009 FR-024) that leaves out `app/`, so the MIT package never ships the AGPL app.
- Share links that hold only the model text open through the engine's decoder (spec 009 FR-021), so Dyad's app-side `retranslate` is not carried over.
- Results are `{ ok: true, value }` or `{ ok: false, error }` with `error.kind`, `code`, `message` and `details` (constitution IV).

The document version is read from `DOC_VERSION` everywhere in the app and its tests; no version number is written by hand.
Designs saved by Dyad (version 4) are refused with the engine's reason; there is no upgrade (greenfield, no back-compat).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Design an architecture in the workspace (Priority: P1)

An engineer opens archline, imports an eventline model or starts from the baseline, writes loads, promises and choices as `.arch` lines or through the panels, and sees what each change did and why.

**Why this priority**: The workspace is the product; the landing and docs exist to bring people to it.

**Independent Test**: Build the app, serve it at its Pages path, and run the workspace end-to-end specs against archline's engine.

**Acceptance Scenarios**:

1. **Given** a first visit, **When** the workspace opens, **Then** the baseline diagram, the header with the three style settings and the panel tabs (Import model, Arch, Load, Services, Data, Trace, Timeline, Metrics) are shown as in Dyad at `e073b39`.
2. **Given** the twitter-pure example, **When** it is imported and Microservices is chosen, **Then** the diagram, Trace list and Timeline come from `project(doc)` and `metrics(doc, view)` of archline's engine, and every node lists what caused it.
3. **Given** an invalid load, `.arch` line or eventline text, **When** it is applied, **Then** the engine's message is shown next to the input and the document is unchanged.
4. **Given** a changed document, **When** the page is reloaded, **Then** it is restored through `webDocumentStore`; when storage is full or blocked, the app warns once, shows "Not saved" and keeps working in memory.
5. **Given** a design, **When** a share link is made and opened in a new tab, **Then** the same design opens; a link over 6,000 characters is refused with a pointer to export.
6. **Given** keyboard-only use, **When** the user tabs through the workspace, **Then** the skip link, every control, every diagram node and every list item are reachable, and Dyad's keyboard table (undo, redo, arrows, Escape) works.

### User Story 2 - Learn what archline does from the landing page and docs (Priority: P2)

A visitor reads the landing page, plays with its live drawing, reads the five docs pages, and opens a design from either in the workspace.

**Why this priority**: It is how people find and learn archline once it is public.

**Independent Test**: Run the site end-to-end specs and the accessibility spec on `/`, every `/docs/<slug>` and the not-found page, which the tests reach by opening a listed route and then moving to an unknown route inside the app (the test server has no fallback, as on GitHub Pages).

**Acceptance Scenarios**:

1. **Given** the landing page, **When** it opens, **Then** its heading, system picker, demand buttons, live drawing, parts list and `.arch` file match Dyad, with the drawing computed by archline's engine.
2. **Given** a demand made on the landing page, **When** "Open this design" is followed, **Then** the workspace opens with those lines in its timeline.
3. **Given** the docs, **When** each of the five pages is opened, **Then** it shows its numbered title block, its drawings, previous and next links, and the Rules page lists every rule in `RULES`.
4. **Given** a phone at 390 px wide, **When** any site page is opened, **Then** nothing is wider than the screen.

### User Story 3 - Open archline at its public address (Priority: P2)

Anyone opens https://bytesbybrandon.github.io/productline/archline/, follows a deep link to the workspace or a docs page, or reloads one, and gets the page, not an error.

**Why this priority**: The issue asks for the published site, and it replaces the unpublished stopgap.

**Independent Test**: Assemble the Pages tree with `scripts/build-pages.js`, serve it at `site` from `pages.json` as `scripts/a11y.js` does, and open each route directly.

**Acceptance Scenarios**:

1. **Given** the Pages tree, **When** `<archline>/`, `<archline>/app/` and `<archline>/docs/<slug>/` are requested directly, **Then** each returns 200 with the app, which renders that route.
2. **Given** a share link `<archline>/app/#m=...`, **When** it is opened, **Then** the design opens and the fragment is cleared, as in Dyad.
3. **Given** the products page at `site`, **When** it is opened, **Then** it lists archline next to eventline.
4. **Given** the published tree, **When** `scripts/a11y.js` runs, **Then** every archline page has no serious or critical WCAG 2.2 AA violation; `scripts/a11y.js` opens each page with reduced motion (`reducedMotion: 'reduce'`), as Dyad's accessibility spec does, so colours are measured once nothing is fading in.

### User Story 4 - The app looks like the Dyad design (Priority: P2)

The owner compares archline's app with the frozen Dyad design and sees the same screens.

**Why this priority**: The owner named Dyad at `e073b39` the final design target, and pixel perfection is a standing rule.

**Independent Test**: Run the visual spec, which compares fixed scenes at fixed viewports with references captured from the Dyad build, and their diagram canvas with archline's own references.

**Acceptance Scenarios**:

1. **Given** each listed scene at 1440 by 900 and 390 by 844, **When** archline's app is captured in the same environment as the reference, **Then** no pixel outside the masked regions differs from Dyad's reference, and no pixel of a masked diagram canvas differs from archline's own reference, at Playwright's default per-pixel threshold; every mask is listed under Pixel check masks with its reason (decision 10).
2. **Given** a later change to the app, **When** a scene no longer matches its committed reference, **Then** the visual spec fails until the reference is updated in a pull request that lists each changed scene.

### Edge Cases

- A saved or shared document of another version, or a damaged one: the engine's decoder refuses it, the baseline (at startup) or the current design (while running) stays, and the reason is shown.
- A share link that holds only the model text: it opens through the engine's decoder with the injected parser (spec 009 FR-021); the app has no `retranslate` of its own.
- No network: the app loads its fonts from its own files, so it looks the same offline.
- Reduced motion: moving dots and the landing opening stop, as in Dyad.
- An unknown path below the archline address: GitHub Pages answers with its own 404 page, because a project site has only one `404.html`, at the repository root, shared with eventline; an unknown route reached inside the app shows Dyad's not-found page.
- A route with or without its trailing slash: both render the same page.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 Location and package**: The app lives in `products/archline/app/` as its own npm workspace package (private, named `archline-app`), added to the root `package.json` `workspaces`, so the MIT engine package stays separate.
- **FR-002 License**: `products/archline/app/LICENSE` is the AGPL-3.0-only text, the app's `package.json` says `"license": "AGPL-3.0-only"`, and the License section of `products/archline/README.md` (which spec 009 FR-024 writes for `site/`) names the app in `app/` as the AGPL-3.0-only exception, worded like eventline's README.
  Note 2026-12-25: the owner changed this license to FSL-1.1-MIT (Functional Source License 1.1, MIT future license); the line above is history.
- **FR-003 Engine boundary**: App code reaches the engine only through the package name `archline` (no subpath, no relative path out of `app/`), and only from `app/src/lib/archline.ts` and `app/src/lib/engine.ts`; views reach the engine and storage through hooks, as Dyad's `eslint.config.js` enforces.
  The ESLint rule restricts the bare name `archline` with `paths` (a pattern would also match `@/lib/archline` and `@/components/archline/*`), and `test/dependencies.test.js` reads `.ts` and `.tsx` files under `app/src`, resolves the `@/` alias, and fails on any import that leaves `app/` or names `archline/<subpath>`.
- **FR-004 No Dyad engine**: Nothing from Dyad's `src/engine/`, `src/types/archline-engine.d.ts` as an engine copy, or `ENGINE-CHANGES.md` is copied into the app; engine behavior the app lacks is a defect for the engine.
- **FR-005 Types**: The app keeps TypeScript declarations for the `archline` module, adapted from Dyad's `src/types/archline-engine.d.ts` to archline's engine, until the engine ships its own; `app/src/lib/archline.ts` re-exports every name the app uses, so the build fails when the engine drops one.
- **FR-006 eventline parser**: The app imports `parse` from `eventline-axi` at the exact version `products/archline/package.json` pins, and injects it into `importEventlineDsl` and the decoders; a test fails when the two pins differ; the app bundles the same installed copy the engine's tests run, so no vendored bundle is needed for the app.
- **FR-007 Storage**: The saved document is loaded and saved only through `webDocumentStore(() => localStorage, { parse })`; Dyad's `src/lib/persistence.ts` is rewired to it, and `test/ports.test.js` gains the same wiring check for the app's persistence file (exactly one `localStorage`, handed to the web store).
  The view preferences `archline.animate` (in `use-animate-preference.ts`) and the drawer widths (in `use-drawer-width.ts`), and the kept copy of a refused document (`archline.document.rejected`, moved out of `persistence.ts` into its own small module) stay plain `localStorage` entries, because they are not documents.
- **FR-008 Screens**: The app has Dyad's routes: `/` (landing), `/app` (workspace), `/docs/:slug` for the five pages in Dyad's `src/docs/pages.ts` (`/docs` goes to the first), and a not-found page, with Dyad's components, copy and behavior, except where this spec says otherwise.
- **FR-009 Base path**: The archline address is a new key in `pages.json` (`"archline": "/productline/archline/"`); Vite's `base`, the router's `basename` (from `import.meta.env.BASE_URL`) and the Playwright `baseURL` derive from it, so `test/pages-root.test.js` still finds the path written only in `pages.json`, and that test also checks the new key.
  Every address the app builds outside the router starts from `import.meta.env.BASE_URL`.
  "Open this design" links are router `Link`s whose `to` stays `/app#m=...`, because the router adds the `basename`; only the page address Dyad's `use-share-links.ts` passes to `shareHash` to keep the link under its length limit (`${window.location.origin}/app`) drops the base path, and is rewritten to `${window.location.origin}${import.meta.env.BASE_URL}app`.
  The same holds for every plain `href` and `window.location` address, which skip the router's `basename`: Dyad's `ErrorBoundary.tsx` (`href="/"`, plain on purpose because the router may have failed), `AppHeader.tsx` (`href="/docs"`) and `ArchReference.tsx` (`href="/docs/arch-language"`) are rewritten.
  An ESLint rule in `app/` (`no-restricted-syntax`) refuses a JSX `href` attribute whose value is a string literal or a template literal starting with `/`, and the app's `lint` script also runs a small check that feeds the rule one such literal and one such template and fails unless both are reported (SC-009).
  The rule does not check addresses built from `window.location`; the only ones are in `use-share-links.ts` (rewritten above) and `persistence.ts` (which builds the share URL from, and clears the fragment onto, the current path, so the base path stays), and the share link and reload end-to-end specs run under the base path (SC-004).
- **FR-010 Routing on GitHub Pages**: The app uses `BrowserRouter`, not `HashRouter`, because the share link uses the fragment (`#m=`).
  The build writes a copy of `index.html` for each known route (`app/index.html`, `docs/index.html` and `docs/<slug>/index.html`) from one route list that the router also uses, so deep links and reloads return 200 and `scripts/a11y.js` visits every route.
  The route list is a data-only module (paths and doc slugs, no component imports), so `vite.config.ts` can import it, and each phase adds the routes of the screens it brings.
  The Playwright suite serves the build with a static server that has no fallback to `index.html`, as `scripts/a11y.js` serves files, so a missing route copy fails a test; `vite preview` is not used, because its fallback would hide one.
  Because of that, every test and scene of the not-found page opens a listed route first and then moves to the unknown route inside the app, as a visitor following a broken in-app link would.
- **FR-011 Fonts**: IBM Plex Sans, IBM Plex Mono and Archivo are served from the app's own files with their OFL licenses, as eventline serves its fonts from `site/assets/fonts/`; the app makes no request to Google Fonts or any other host.
- **FR-012 Addresses**: Links to eventline and to the repository use the productline addresses, so `test/old-address.test.js` passes; Dyad's links to `bytesbybrandon.github.io/eventline/` are rewritten.
- **FR-013 What is left out of Dyad**: The app does not carry `@dyad-sh/react-vite-component-tagger`, `made-with-dyad.tsx`, `vercel.json`, `playwright-dyad.config.ts`, `e2e-tests/fixtures/dyad/`, `.dyad/`, pnpm files, or shadcn/ui components and dependencies the reused code does not import (such as `@tanstack/react-query` if no view uses it).
- **FR-014 Records**: Dyad's `DESIGN.md`, `PRODUCT.md`, `design-binding.json` and `docs/design-gaps.md` move into `products/archline/app/`, updated to archline's paths, npm commands and open gaps; Dyad's `docs/roadmap.md` and engine proposals stay in Dyad.
- **FR-015 Tests**: The app's checks are `lint`, `typecheck`, `build` and a Playwright suite run against the production build served at the archline path, with the bundled Chromium (not `channel: "chrome"`), in a new CI job; the app has no `test` script, so the root `npm test` does not start Playwright.
  archline's `test` script stays `node --test`, whose default patterns match no app file (the Dyad specs are `*.spec.ts`).
- **FR-016 End-to-end parity**: Every Dyad end-to-end spec is carried over, changed or dropped as the table in the plan says; an assertion that changes because of an engine decision of #226 is changed in the same pull request and listed with that decision.
- **FR-017 Accessibility**: Dyad's `accessibility.spec.ts` (every page at 1440 by 900 and 390 by 844, every workspace panel, skip links, light only) passes, and `scripts/a11y.js` passes on the assembled Pages tree.
- **FR-018 Pixel checks**: References are captured by running the Dyad build at `e073b39` under Playwright at 1440 by 900 and 390 by 844, with reduced motion and a fixed clock, in the same pinned Playwright container image the compare runs in; they are committed with the visual spec.
  Dyad's request for the Google Fonts stylesheet (`fonts.googleapis.com/css2`) is answered with the app's own `@font-face` rules, with every `url()` rewritten to an absolute `https://fonts.gstatic.com/<file>` address, and every `fonts.gstatic.com` request is answered with the file of that name in `app/public/fonts`; without the rewrite, the app's relative or base-path `url()` values would resolve against `fonts.googleapis.com` or Dyad's own origin and fall back silently.
  Font requests are answered with `Access-Control-Allow-Origin: *`, because the fonts are cross-origin to Dyad's page, and the capture first runs `document.fonts.load('16px "<family>"')` for each family, because a browser loads a face only when the page uses it (the workspace scenes use no Archivo), then fails if any font request goes unanswered or any of the three families has no `FontFace` in `document.fonts` with `status === "loaded"`.
  The self-hosted Archivo keeps the `wdth` axis (62 to 125) Dyad asks for, so both builds draw with the same font files.
  pnpm is installed in the image at the version Dyad's CI uses (11.24.0), because Dyad's `package.json` names no `packageManager`.
  Everything outside the diagram canvas (layout, panels, typography, landing and docs chrome) matches Dyad's references at 0 differing pixels (decision 10).
  The diagram canvas is masked in the Dyad comparison and compared instead with archline's own references, recorded once in the same image from the engine output of `main` when phase 4 lands, also at 0 differing pixels.
  A landing or docs drawing that differs from Dyad only because of Appendix B items of spec 009 gets the same treatment for its drawing region.
  Every mask is listed under Pixel check masks with its reason.
- **FR-019 Publishing**: `scripts/build-pages.js` copies `products/archline/app/dist` to the archline folder below `site`, `pages.yml` and `ci.yml` build the app before assembling, `pages/index.html` links to archline, and `test/build-pages.test.js` covers the new layout and link.
  `AGENTS.md` replaces its rule that archline is not in `scripts/build-pages.js`, and `docs/guardrails/RELEASE.md` records the go-live.
  Before merge, every entry of the route list (including `/docs`) is requested from the assembled tree, served as `scripts/a11y.js` serves it, and must return 200.
- **FR-020 Disclosure**: The disclosure check keeps scanning the assembled Pages tree (which now holds the built app) and lists `products/archline/app` among its packages; it stays required.
- **FR-021 Retiring `site/`**: `products/archline/site/` (with `site/vendor/eventline.js`, `site/vendor/kernel.js` and `site/LICENSE` from spec 009), `test/vendor.test.js`, and `scripts/build-site.js` with its rebuild test if only `site/` uses them, are removed; `test/dependencies.test.js`, `test/ports.test.js`, the `measure` paths and tiers in `products/archline/package.json`, the README, `docs/architecture/README.md`, constitution III, VI and Additional Constraints, and the ARCHITECTURE, FRONTEND and TEST-STRATEGY guardrails stop naming `site/`.
- **FR-022 Decision record**: One new ADR (the next free number after #226's) records the app's location, stack, license, engine boundary, routing and fonts.
  The constitution is amended in phase 1 to add `app/` beside `site/` as a composition root (III) and to say the app's own UI dependencies are not engine runtime dependencies (Additional Constraints), and again in phase 5 to drop `site/`; each is a minor version bump.
  The FRONTEND guardrail is rewritten in phase 1 to the Dyad design the app is built against (no requirement panel, light only), so phases 1 to 4 do not deviate from it.
- **FR-023 Go-live**: The publishing pull request runs the `open-source-readiness` skill and a disclosure review, and merges on green with those results attached; the owner's go-live approval that `docs/guardrails/RELEASE.md` requires was given on 2026-12-22 (owner decision 8), and the pull request cites it.
  A finding of either check that blocks a public release stops the merge until it is fixed.
- **FR-024 One Playwright**: The root `playwright` and the app's `@playwright/test` are the same version, so one browser install serves `scripts/a11y.js`, the app suite and the container image the pixel checks run in.

### Key Entities

- **Route list**: the known routes (`/`, `/app`, `/docs/<slug>`), one module read by the router and the build.
- **Scene**: one screen state at one viewport, with its Dyad reference image, its listed masks, and archline's own reference of each masked drawing region.
- **Parity table**: each Dyad end-to-end spec with its outcome (carried, changed, dropped) and reason.

## Pixel check masks

Each region masked in the Dyad comparison is listed here with its reason (decision 10).
A mask hides content with CSS in both builds while the Dyad comparison is taken (`visibility: hidden`, or `display: none` for content only archline has), rather than painting over a box, so drawers, dialogs and flyouts drawn above the content, and the boxes around it, are still compared with Dyad.
archline's own reference of each scene (a full screenshot in `app/e2e/visual/references/archline/`) pins what the masks hide, at 0 differing pixels.
The unmasked first capture showed every pixel outside these regions equal to Dyad's at both viewports.

| Scenes | Content masked | Reason |
|---|---|---|
| Every workspace scene (baseline, twitter-pure, its eight tabs, the statements flyout and the share dialog) | The diagram and its minimap; the canvas paper, legend and zoom bar are still compared | Decision 10; the baseline shows B6 (spec 002 Q13, the API Server's write arrow to its store) and B5, and twitter-pure in Microservices shows B1, B2, B4, B12 and B13 |
| twitter-pure, its eight tabs and the statements flyout | The Trace panel's node list and node count | They list the engine's nodes, which B1, B2, B12 and B13 change |
| The eight tab scenes | The Timeline entries, and the "Started from" line under them | The entries list the nodes each change added and removed (same items), and their height moves the line under them |
| The eight tab scenes | The Services and Components values in Metrics | They count the engine's nodes (same items) |
| Every workspace scene on a phone (390 by 844) | The header's controls; the header's box, border and height are still compared | Not Appendix B: Dyad's header is 664 px wide on a phone and runs off the screen, and archline's fits it by moving the three style toggles into the Document menu below 1024 px (#285); on Dyad, clicks in that header and in the drawers scroll the whole page sideways, so the phone scenes scroll it back before the capture |
| Every workspace scene that shows the Import model or Arch tab | Nothing is hidden; the tab is laid out as Dyad's (`min-height: 0; display: block`), so its text box has Dyad's height and the whole tab is still compared | Not Appendix B: in archline the text box fills the panel, and Dyad's leaves it empty |
| Share dialog | The share link's text and its selection; the field is still compared | Not Appendix B: the link holds the format 7 document (spec 009 User Story 5) below the archline address (FR-009) |
| Landing, settled and with the zone demand | The live drawing; the sheet and its figures are still compared | The box office's `ticket-mailer` writes the `ticket-mailed` event it records to the Event Store (B6 and B12, spec 002 N2) |
| Docs: Reading the diagram, Loads and promises | Each drawing | The same `ticket-mailer` write as the landing drawing |
| Docs: Rules and findings | The rules only archline has, left out (`display: none`) so the page lays out as Dyad's | The page lists the engine's `RULES`, and archline's adds `name-ambiguous` (B8), `event-unrecorded` (B12), `read-model-unfed` (B14) and `relay-unwritten` (B16, #275) |

Paused SVG animations keep the time they paused at, which varies from run to run, so the visual spec sets every paused drawing to time 0 before it compares, in both builds.

## Success Criteria *(mandatory)*

- **SC-001**: Every carried and changed end-to-end spec passes in CI against archline's engine, and every change from Dyad's assertions is listed with its #226 decision.
- **SC-002**: `scripts/a11y.js` reports 0 serious or critical violations on every archline page of the assembled tree, and the accessibility spec reports none in any panel.
- **SC-003**: Every scene matches its Dyad reference with 0 differing pixels outside listed masks, and each masked drawing region matches archline's own reference with 0 differing pixels, at both viewports.
- **SC-004**: Direct requests for every route return 200 from the assembled tree, and a share link opened from `<archline>/app/` restores its design.
- **SC-005**: The boundary checks fail when a file in `app/src/` imports an engine file by path or `archline/<subpath>`, and pass on the app.
- **SC-006**: The app makes no request outside its own origin when the landing, workspace and docs load (checked with Playwright request logging).
- **SC-007**: Compressed JavaScript per route is measured at build and reported in each pull request; the landing page's figure is compared with the 200 kB ceiling of the shared frontend guide, and an overrun is recorded in `design-gaps.md` with an issue.
- **SC-008**: Root `npm test`, archline's `node --test` (goldens unchanged), the disclosure check and the accessibility job stay green on every phase's pull request.
- **SC-009**: The app's `lint` fails when its `href` rule stops reporting a root-relative literal or template, and passes on the app.

## Assumptions

- #226 merges before phase 1 starts, and its engine passes the contract above; where it does not, the phase waits for an engine fix.
- npm resolves `archline` to the workspace package `products/archline`, and Vite bundles the CommonJS packages `eventline-axi` and `@productline/kernel` for the browser, as Dyad's build does today.
- When archline's exact `eventline-axi` pin equals the version of the workspace package `products/eventline` (1.28.1 on 2026-12-23), npm may link the workspace instead of the registry release; the app then bundles the same copy the engine's tests use, and which copy that must be is spec 009's pin decision (FR-020), not this spec's.
- Docker can run the pinned Playwright image on the machine that captures the references; otherwise the capture runs in a CI job (see the owner questions in plan.md).

## Out of scope

- Page-view counting (shared frontend guide FE-28) and a privacy page; recorded as a gap.
- Rendering pages to HTML at build time (FE-22, pages are empty without script); recorded as a gap.
- A shared productline `404.html`.
- A dark theme, accounts, hosted storage, collaboration and AI features (Dyad's `PRODUCT.md`).
- Any engine change; engine gaps go to #226 or a follow-up issue.
- Running the Dyad workbench on archline's engine (#234): the owner froze Dyad at `e073b39`, so the references and the design target are Dyad with its own engine, and #234 was closed as superseded on 2026-12-23 (owner decision 9).
