# Feature Specification: a live frontline page on the site

**Feature Directory**: `specs/075-frontline-web`

**Created**: 2026-12-25

**Status**: Draft, for the spec review

**Input**: The owner's ask of 2026-12-25: "i think we need to add frontline but make it actually do processing of eventline dsl".
frontline has no web page today; it is only `frontline-axi` on npm, built from `products/frontline` (MIT).
The page lets a person paste or pick an eventline model and runs frontline's real engine on it in the browser.

## Summary

A static page at the `frontline` address in `pages.json` runs `frontline()` from `products/frontline/src/` on the text in a plain textarea.
It shows the counts, the screens with the `@trigger` lines to copy for the suggested ones, the elements with no screen, the findings and the wireframe that `wireframeHtml` draws, in a sandboxed iframe.
The engine is bundled for the browser into one committed file, `products/frontline/site/frontline.js`, the way eventline's playground bundle is, with a gzip limit.
What the page shows is what `frontline-axi` prints for the same model, and a test holds that on every fixture.

## What exists today

Verified on `origin/main` at `015e2c4`.

- `frontline(text, { parse, check, file })` in `products/frontline/src/index.js` is pure ESM; `src/` imports only `@productline/kernel`, and `parse` and `check` are injected.
- `bin/cli.mjs` injects `eventline-axi`'s `parse` and `check`, the npm tarballs pinned in `products/frontline/package.json` (`eventline-axi` 1.29.0, `@productline/kernel` 0.1.2).
- The tables `frontline-axi` prints are built in `bin/cli.mjs`: `countsOf` (the home view's counts), `screens` (the `screens`, `copy` and `no_screen` rows) and `findingRows` (the `check` rows).
  `bin/cli.mjs` imports `node:fs`, `node:path` and `node:util`, so it cannot be bundled for the browser.
- eventline's `site/eventline.js` replaces `lib/rules/extensions.js` with a stub that throws, so it cannot run frontline, whose `front` rules are an extension.
- `scripts/build-pages.js` assembles the Pages tree from `pages.json` (`site`, `root`, `archline`, `productline`); `pages/index.html` lists eventline and archline.
- `scripts/dev.mjs` serves the spec 068 mocks at `<site>frontline/`, in development only.
- A prototype in scratch bundled `src/index.js` with `eventline-axi` and the kernel through Vite's library build as one IIFE: 246,425 bytes, 78,711 gzip.
  Run in `node:vm`, its `report` and `html` were byte-equal to the CLI's on all six fixtures.

## User Scenarios and Testing

### User Story 1: Run frontline on a model I paste (Priority: P1)

A person pastes an eventline model into the textarea and sees, without installing anything, the screens frontline finds, what the model leaves unsaid about them, and the wireframe.

**Independent Test**: Open the page from a local build, replace the text with `billing.dsl`, and see 1 stated and 2 suggested screens, the `@trigger` lines of the 2 suggested ones, and the wireframe; the same numbers and rows as `frontline-axi billing.dsl` and `frontline-axi screens billing.dsl`.

**Acceptance Scenarios**:

1. **Given** the page has loaded, **When** the person pastes a model that parses, **Then** the counts, the screens, copy and no-screen tables, the findings table and the wireframe all show that model.
2. **Given** a model that does not parse, **When** it is in the textarea, **Then** the status line says `parse failed: model.dsl:<line>: <message>`, as the CLI does, and the last results that parsed stay on screen, marked as from an earlier version of the text.

### User Story 2: Start from an example (Priority: P1)

A person who has no model picks one from a list and sees frontline's output for it at once.

**Independent Test**: Pick each example in turn and see its counts change to the CLI's for that file.

**Acceptance Scenarios**:

1. **Given** the page has just loaded, **Then** the first example is in the textarea and its results are shown.
2. **Given** any example, **When** the person picks it, **Then** its text replaces the textarea's and the results follow.

### User Story 3: Copy the lines that make a suggested screen real (Priority: P2)

A person sees each suggested screen's `@trigger` lines as text they can select and copy into their model.

**Independent Test**: On `twitter-pure.dsl`, the copy table lists the same screen and trigger pairs as `frontline-axi screens twitter-pure.dsl`.

### User Story 4: Find the page (Priority: P2)

A visitor to the products page sees frontline listed beside eventline and archline and follows the link to the page.

### Edge Cases

- An empty textarea is a model that parses to nothing: the page shows what the engine returns for it, as the CLI would for an empty file.
- A model that throws something other than a parse error (an engine bug) shows `frontline hit an unexpected error: <message>` in the status line, as the CLI's exit 70 message reads.
- A very large paste runs on the main thread; the run is debounced, so typing does not rerun the engine on every key.
- The wireframe's `#L<n>` links stay inside the iframe and scroll it; the iframe has no script and no same-origin access.
- The page needs JavaScript; without it the textarea is shown with a one-line note that the results need JavaScript.

## Requirements

### Functional Requirements

**The engine in the browser**

- **FR-001**: `products/frontline/site/frontline.js` MUST bundle `src/index.js` unchanged, with `eventline-axi`'s `parse` and `check` and `@productline/kernel` as `products/frontline` resolves them (the CLI's pins, so `eventline-axi` 1.29.0, not the workspace's 1.30.0).
- **FR-002**: The bundle MUST be built by `products/frontline/scripts/build-site.mjs` with Vite's library build, which the root already has as a dev dependency, and committed, as eventline's `site/eventline.js` is; no new dependency and no CI build step.
- **FR-003**: The rows the page shows MUST come from the same code as the CLI's: [NEEDS CLARIFICATION: where `countsOf`, the `screens` rows and `findingRows` live, see Q1].
- **FR-004**: For every file in `products/frontline/test/fixtures/` run under the same file name, a `node --test` case MUST run the committed bundle in `node:vm` and show:
  - its counts equal `countsOf` of the CLI's run;
  - its screens, copy and no-screen rows, printed with the CLI's TOON formatter, equal `frontline-axi screens <fixture>`'s output;
  - its finding rows, printed the same way, equal the table in `frontline-axi check <fixture>`'s output;
  - its wireframe equals the CLI's `html`, byte for byte.
  The case is also the bundle's stale check: a change to `src/` that is not rebuilt fails it, with the message to run the build script.

**The page**

- **FR-005**: `products/frontline/site/index.html` MUST be a static page with a labelled plain `<textarea>`, a labelled `<select>` of examples, a status line (`role="status"`), the counts, four tables (screens, copy, no screen, findings) with header cells scoped to columns, and an `<iframe sandbox="" title="...">` that shows the wireframe through `srcdoc`.
- **FR-006**: The examples MUST be copies of fixtures, written to `products/frontline/site/examples/` by the build script: `billing.dsl`, `twitter-pure.dsl` and `twitter-ui.dsl`, in that order.
- **FR-007**: The page MUST run the engine with the file name `model.dsl` on load, on a pick and after typing pauses for 300 ms.
- **FR-008**: The page MUST use the site's existing styles and invent no new look: [NEEDS CLARIFICATION: which existing look, see Q2].
- **FR-009**: Every link and asset path on the page MUST be relative, since `test/pages-root.test.js` allows the Pages paths only in `pages.json`.
- **FR-010**: Every value from the model MUST reach the page as text (`textContent`), never as markup, except the wireframe, which goes only into the sandboxed iframe's `srcdoc`.

**The site**

- **FR-011**: `pages.json` MUST gain `"frontline": "<site>frontline/"`, and `scripts/build-pages.js` MUST copy `products/frontline/site` there, refusing a `frontline` that is not a folder below `site` or is the same folder as another product's, as it does for the others.
- **FR-012**: `pages/index.html` MUST list frontline after archline, with one sentence that says what it does.
- **FR-013**: `scripts/dev.mjs` MUST serve `products/frontline/site` at the `frontline` address, and the spec 068 mocks move to `<site>frontline-mocks/`, still in development only.
- **FR-014**: `products/eventline/bundle-limits.json` MUST gain a limit for `../frontline/site/frontline.js`, so the CI size table and its pull request comment show the bundle; the limit is 82,000 bytes gzip, about 4% over the prototype.
  eventline's test that its limits list exactly its own bundles reads only its `site/` keys.
- **FR-015**: The page is in the Pages tree that CI stages, so the disclosure guard and the WCAG 2.2 AA check cover it with no change to either; both MUST pass.

**Docs**

- **FR-016**: `products/frontline/README.md` and the root `README.md` row MUST say the page exists and what it shows, through docs-steward in maintain mode.

### Key Entities

- **Page result**: the counts, the four row lists and the wireframe HTML for one run of the engine, or the parse error with its line.

## Success Criteria

- **SC-001**: FR-004's case passes on all six fixtures.
- **SC-002**: `site/frontline.js` is under its limit, and its size is in the pull request.
- **SC-003**: `node scripts/a11y.js` passes on a Pages tree that holds the page, run locally before the pull request and in CI.
- **SC-004**: In a browser, on a local build, the four steps of the demo plan show the CLI's numbers for each example, the `@trigger` lines of the suggested screens, a parse error with its line, and a wireframe link that scrolls inside the iframe.
- **SC-005**: Root `npm test` and `npm run measure` in `products/frontline` pass; every new function's measured CC is in the pull request.

## Out of Scope

- Any change to what the engine draws or reports, and any change to eventline's bundles.
- A code editor, syntax colours, share links, downloads or a file picker; the textarea and the examples only.
- React, or a place in the productline app.
- frontline's own branding; it comes later.
- Running the engine in a worker.
- Trimming the rule text out of the bundle, as eventline's does; a follow-up if the size matters.

## Open Questions

- **Q1** (FR-003): The counts and rows the CLI prints are built in `bin/cli.mjs`, which the browser cannot load.
  - **A (recommended)**: Move `countsOf`, the `screens` row building and `findingRows` unchanged into a new pure `src/rows.js`, which `bin/cli.mjs` and the page both import.
    The engine functions do not change, the CLI's goldens prove its output does not change, and there is one copy of the code.
    It adds one file to the published `src/`.
  - **B**: Leave `bin/` and `src/` untouched and write the same row building again in the page's code, with FR-004's parity test as the only guard against drift.
- **Q2** (FR-008): Which existing look the page takes.
  - **A (recommended)**: The products page's look (`pages/index.html`: its colours, type and bordered boxes), which is the page a visitor comes from, with the tables and textarea in the same colours.
  - **B**: eventline's playground look, linking `../eventline/frontstage.css` and `../eventline/playground.css`; richer, but it ties the page to eventline's stylesheets and their class names.

## Clarifications

None yet.
