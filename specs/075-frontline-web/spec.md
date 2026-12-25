# Feature Specification: a live frontline page in the app

**Feature Directory**: `specs/075-frontline-web`

**Created**: 2026-12-25

**Status**: Revised for the spec review on 2026-12-25, after the owner's correction (React and Vite, in the app)

**Input**: The owner's ask of 2026-12-25: "i think we need to add frontline but make it actually do processing of eventline dsl".
frontline has no web page today; it is only `frontline-axi` on npm, built from `products/frontline` (MIT).
The owner's correction of 2026-12-25: the page is React and Vite like everything else, built inside the app at `products/productline/app` (spec 071), not a static page.

## Summary

The app gains a third build mode, `frontline`, served at the `frontline` address in `pages.json`.
Its one page runs `frontline()` from `frontline-axi` on the text in a plain textarea, through one adapter file, and shows the counts, the screens with the `@trigger` lines to copy for the suggested ones, the elements with no screen, the findings and the wireframe that `wireframeHtml` draws, in a sandboxed iframe.
The look is archline's components and theme, as a placeholder.
The row building the CLI prints moves unchanged into `frontline-axi`'s `src/rows.js`, so the page and the CLI build their rows from one copy.
The module-graph check keeps frontline-only code out of the archline and productline builds, and keeps archline's engine and productline's store out of the frontline build.

## What exists today

Verified on `origin/main` at `015e2c4`.

- `frontline(text, { parse, check, file })` in `products/frontline/src/index.js` is pure ESM; `src/` imports only `@productline/kernel`, and `parse` and `check` are injected.
- The tables `frontline-axi` prints are built in `bin/cli.mjs`: `countsOf` (the home view's counts), the row building inside `screens` (the `screens`, `copy` and `no_screen` rows) and `findingRows` (the `check` rows).
  `bin/cli.mjs` imports `node:fs`, `node:path` and `node:util`, so the browser cannot load it.
- The app makes two builds from one source tree: `vite build` (archline, `dist/`) and `vite build --mode productline` (`dist-productline/`).
  The mode picks the base, the output folder, the route copies and `@/route-table` (`src/route-tables/archline.tsx` or `productline.tsx`).
  `moduleGraphCheck` in `vite.config.ts` fails a build whose module graph holds a module the other build owns (`FORBIDDEN`).
  `scripts/check-route-weights.mjs` holds each route's compressed JavaScript to 200 kB for a public page and 285 kB for a workspace.
- `src/main.tsx`, shared by both builds, creates archline's engine (`createEngine`, `archline-axi`) for `EngineContext`.
- The app pins `eventline-axi` to the 1.29.0 tarball, the same pin as `frontline-axi`; from the app, `eventline-axi` resolves to 1.29.0 (`products/productline/node_modules/eventline-axi`).
  frontline's output on the six fixtures is the same under the workspace's eventline 1.30.0 (`report` and `html` byte-equal, checked in scratch).
- `frontline-axi` is a workspace package, linked at the root `node_modules/frontline-axi`; the app does not list it.
- `scripts/build-pages.js` assembles the Pages tree from `pages.json` (`site`, `root`, `archline`, `productline`); `pages/index.html` lists eventline and archline.
- `scripts/dev.mjs` serves the spec 068 mocks at `<site>frontline/`, in development only.
- A prototype in scratch, since removed, measured the frontline mode:
  - With the shared `src/main.tsx`, the entry chunk was 124.87 kB gzip, because it holds archline's engine.
  - With a frontline entry that leaves the engine out, the entry chunk was 84.06 kB and the page chunk 118.87 kB, for 200.73 kB compressed JavaScript on `/` as `check-route-weights.mjs` counts it.
  - About 79 kB of the page chunk is eventline's checker and its rule catalogue.

## License

The app is FSL-1.1-MIT, and the adapter, the page and the route table are app code under it.
frontline's engine stays MIT in `products/frontline`; the app imports it by package name, as it imports `eventline-axi`, and copies none of its source.
`src/rows.js` is frontline code, MIT.

## User Scenarios and Testing

### User Story 1: Run frontline on a model I paste (Priority: P1)

A person pastes an eventline model into the textarea and sees, without installing anything, the screens frontline finds, what the model leaves unsaid about them, and the wireframe.

**Independent Test**: Open the frontline build, replace the text with `billing.dsl`, and see 1 stated and 2 suggested screens, the `@trigger` lines of the 2 suggested ones and the wireframe: the numbers and rows of `frontline-axi billing.dsl` and `frontline-axi screens billing.dsl`.

**Acceptance Scenarios**:

1. **Given** the page has loaded, **When** the person pastes a model that parses, **Then** the counts, the screens, copy and no-screen tables, the findings table and the wireframe all show that model.
2. **Given** a model that does not parse, **When** it is in the textarea, **Then** the status line says `parse failed: model.dsl:<line>: <message>`, as the CLI words it, and the last results that parsed stay on screen, marked as from an earlier version of the text.

### User Story 2: Start from an example (Priority: P1)

A person who has no model picks one from a list and sees frontline's output for it at once.

**Independent Test**: Pick each example in turn and see its counts change to the CLI's for that file.

**Acceptance Scenarios**:

1. **Given** the page has just loaded, **Then** the first example is in the textarea and its results are shown.
2. **Given** any example, **When** the person picks it, **Then** its text replaces the textarea's and the results follow.

### User Story 3: Copy the lines that make a suggested screen real (Priority: P2)

A person sees each suggested screen's `@trigger` lines as text they can select and copy into their model.

**Independent Test**: On `twitter-pure.dsl`, the copy table lists the screen and trigger pairs of `frontline-axi screens twitter-pure.dsl`.

### User Story 4: Find the page (Priority: P2)

A visitor to the products page sees frontline listed beside eventline and archline and follows the link to the page.

### Edge Cases

- An empty textarea parses to an empty model: the page shows what the engine returns for it, as the CLI does for an empty file (0 screens, 1 gap: no flow).
- A throw that is not a parse error (an engine bug) shows `frontline hit an unexpected error: <message>` in the status line, as the CLI's exit 70 message reads, and is reported through the app's `reportError`.
- A large paste runs on the main thread; the run waits until typing pauses, so it does not rerun on every key.
- The wireframe's `#L<n>` links stay inside the iframe and scroll it; the iframe has no script and no same-origin access.
- A path below the frontline address that is not `/` shows a not-found page with a link back to `/`.

## Requirements

### Functional Requirements

**The rows, shared with the CLI**

- **FR-001**: `products/frontline/src/rows.js` MUST hold `countsOf`, `screenRows` (the `screens`, `copy` and `no_screen` rows `screens` prints) and `findingRows`, moved unchanged from `bin/cli.mjs`, and `src/index.js` MUST export them.
  `bin/cli.mjs` MUST import them from there; the CLI goldens and `test/cli.test.js` pass unchanged, which shows its output did not change.
- **FR-002**: `src/rows.js` MUST import no `node:` module and no `eventline-axi`; the existing purity test covers it.
  No engine function in `src/` changes.

**The frontline build**

- **FR-003**: `vite build --mode frontline` MUST build the app's frontline mode to `dist-frontline/`, with the base `pages.frontline`, the route table `src/route-tables/frontline.tsx` through `@/route-table`, and the route copies of `FRONTLINE_ROUTES` (`["/"]`) in `src/routes.ts`.
  The app's `build` script runs it after the two builds it runs today.
- **FR-004**: The frontline build MUST start from `src/frontline-main.tsx`, which renders `App` without `EngineContext`, so archline's engine stays out of it.
  `vite.config.ts` swaps the entry in `index.html` for this mode only; `src/main.tsx` does not change.
- **FR-005**: `src/lib/frontline.ts` MUST be the only file that imports `frontline-axi`, and the frontline page's only way to `eventline-axi`'s `parse` and `check`.
  It exports `runFrontline(text)`, which calls `frontline()` with the file name `model.dsl` and the rows of FR-001, and returns the page result of the data model, or the parse error or unexpected error, worded as the CLI words them.
  The lint rule that already guards `archline-axi` and `productline-project` guards `frontline-axi` the same way.
- **FR-006**: The app MUST list `frontline-axi` as a dependency at its workspace version, `0.1.0`, as it lists `archline-axi`.
- **FR-007**: `moduleGraphCheck` MUST gain a `frontline` entry and extend the other two:
  - The archline and productline builds must not hold `src/route-tables/frontline.tsx`, `src/frontline-main.tsx`, `src/pages/Frontline.tsx`, `src/components/frontline/`, `src/lib/frontline.ts` or `frontline-axi`'s real path.
  - The frontline build must not hold the archline and productline route tables, their pages, `src/lib/engine.ts`, `src/lib/archline.ts`, `src/lib/project.ts`, `src/lib/project-store.ts`, `archline-axi`'s real path or productline's store.
  A leak experiment, adding a forbidden import, MUST make each build fail once, recorded in the pull request.

**The page**

- **FR-008**: `src/pages/Frontline.tsx` MUST show, with archline's `components/ui` parts and `src/styles/theme.css` and no new colours:
  - a labelled `Select` of examples;
  - a labelled plain `Textarea`;
  - a status line (`role="status"`);
  - the counts;
  - four tables (screens, copy, no screen, findings) with column headers;
  - an `<iframe sandbox="" title="...">` that shows the wireframe through `srcDoc`.
  The textarea stays plain: the real editor is spec 074's.
- **FR-009**: The examples MUST be copies of frontline's fixtures in `src/examples/frontline/`: `billing.dsl`, `twitter-pure.dsl` and `twitter-ui.dsl`, in that order, and a test MUST show they equal the fixtures byte for byte.
- **FR-010**: The page MUST run the engine on load, on a pick and 300 ms after typing stops.
- **FR-011**: Every value from the model MUST reach the page as React text, never as markup, except the wireframe, which goes only into the sandboxed iframe's `srcDoc`.
- **FR-012**: Every address MUST come from `pages.json` or `import.meta.env.BASE_URL`, as the lint href rules and `test/pages-root.test.js` require.

**Parity**

- **FR-013**: A `node --test` case in the app MUST run `runFrontline` from `src/lib/frontline.ts`, as the page calls it, on every file in `products/frontline/test/fixtures/`.
  For each fixture it shows that the result deep-equals `frontline()` plus the rows of FR-001, run on the `eventline-axi` that `frontline-axi` itself resolves (the CLI's).
  For one fixture it also runs the `frontline-axi` binary and shows that `-f json`'s counts and `draw -o`'s file equal the result's counts and wireframe.
  It also checks the parse error message against the CLI's for a broken model, and the examples of FR-009.
  When the app's `eventline-axi` and the CLI's give different output, this case fails.

**Weight and checks**

- **FR-014**: `scripts/check-route-weights.mjs` MUST list the frontline build's `/` route with `src/pages/Frontline.tsx`.
  It is measured at 200.73 kB, which is 0.73 kB over the 200 kB public-page ceiling.
  Its ceiling: [NEEDS CLARIFICATION: Q1].
- **FR-015**: A Playwright suite `e2e-frontline/` with its own config, served by `e2e/serve.mjs` from `dist-frontline/`, MUST check:
  - the first example's counts on load;
  - a pick;
  - a parse error and its line;
  - a wireframe link that scrolls inside the iframe;
  - axe with no serious or critical finding.
  `npm run e2e:frontline` runs it, and the `archline app` CI job runs it after the two suites it runs today.
- **FR-016**: archline's `/app` and every archline and productline e2e and pixel check MUST stay green and unchanged.

**The site**

- **FR-017**: `pages.json` MUST gain `"frontline": "<site>frontline/"`, and `scripts/build-pages.js` MUST copy `products/productline/app/dist-frontline` there, refusing a `frontline` that is not a folder below `site` or is another product's folder, as it does for the others.
- **FR-018**: `pages/index.html` MUST list frontline after archline, with one sentence that says what it does.
- **FR-019**: `scripts/dev.mjs` MUST serve the app's frontline mode at the `frontline` address, with its own Vite cache, and the spec 068 mocks move to `<site>frontline-mocks/`, still only in development.
- **FR-020**: The page is in the Pages tree CI stages, so the disclosure guard and the WCAG 2.2 AA check cover it with no change to either; both MUST pass.

**Docs**

- **FR-021**: `products/frontline/README.md` and the root `README.md` row MUST say the page exists and what it shows, through docs-steward in maintain mode.

### Key Entities

- **Page result**: the counts, the four row lists and the wireframe HTML of one run of the engine, or the parse error with its line (see `data-model.md`).

## Success Criteria

- **SC-001**: FR-013's case passes on all six fixtures.
- **SC-002**: The frontline route's weight is printed by `check-route-weights.mjs`, is under the ceiling Q1 sets, and is in the pull request.
- **SC-003**: Each build's module graph holds nothing FR-007 forbids, and the leak experiment fails each build once.
- **SC-004**: `npm run lint`, `npm run typecheck`, `npm run build`, `npm run e2e`, `npm run e2e:productline` and `npm run e2e:frontline` pass in the app, with no archline pixel reference changed.
- **SC-005**: `node scripts/a11y.js` passes on a Pages tree that holds the page.
- **SC-006**: Root `npm test` and `npm run measure` in `products/frontline` pass; every new function's measured CC is in the pull request.

## Merge points with spec 074

Spec 074, the Model aspect, is being built in the same app on `feat/productline-model-aspect`.
This spec keeps out of its files: `Workspace.tsx`, `AppHeader.tsx`, `use-project` and `ModelPanel`, and also `Project.tsx`, `main.tsx` and `vite-env.d.ts`, which 074 also edits.
The files both change, and how they meet:

- `vite.config.ts`: 074 adds an alias, `optimizeDeps.include` and `FORBIDDEN.archline` entries; this spec adds the mode, the entry swap and `FORBIDDEN.frontline` and its entries in the other two lists. They are separate lines, and the second branch to merge adds the other's entries to each list it touches.
  074's new modules (`src/components/model/`, `src/lib/model/`, `src/lib/eventline-app.ts`) belong in `FORBIDDEN.frontline` once both are in.
- `eslint.config.js`: 074 adds a rule block; this spec adds `frontline-axi` to the adapter rule. They are separate blocks.
- `package.json` of the app: 074 moves `eventline-axi` to the 1.30.0 tarball and adds `"test": "node --test test/"`; this spec adds `frontline-axi`, `e2e:frontline`, the third build and the same `test` line.
  After 074's pin move, the app's `eventline-axi` is 1.30.0 and the CLI's is 1.29.0; FR-013 then shows whether they still agree, which they do today on all six fixtures.
- The root `package-lock.json`: both add hunks to the app's entry; the second to merge reruns `npm install` and keeps both.
- `e2e/serve.mjs` and `.github/workflows/ci.yml`: only this spec, as far as 074's plan says.

## Out of Scope

- Any change to what the engine draws or reports, and any change to eventline's bundles.
- A code editor, syntax colours, share links, downloads or a file picker; the textarea and the examples only.
- A Screens route inside the productline build; that is the later Screens aspect.
- frontline's own branding; the look is archline's until then.
- Running the engine in a worker.
- Trimming the rule text out of the page chunk; a follow-up.

## Open Questions

- **Q1** (FR-014): The frontline route weighs 200.73 kB, 0.73 kB over the 200 kB public-page ceiling.
  - **A (recommended)**: Hold it to the 285 kB workspace ceiling, as archline's `/app` and productline's `/`, since it is a tool page that runs the engine and not a landing page; that leaves 84 kB of room for the Screens aspect.
  - **B**: Hold it to 200 kB and win the 0.73 kB back in this spec, by trimming the rule text eventline's checker carries, a change in how the app bundles `eventline-axi` whose saving is not measured yet.
  - **C**: Hold it to 200 kB and use a native `select` instead of the Radix `Select`, which saves a few kB but leaves archline's components for one control.

## Clarifications

### Session 2026-12-25 (team lead)

- Q: Static page or React? → A: React and Vite in the app at `products/productline/app`, as a third build mode `frontline` (option a), not a Screens route in the productline build (owner's correction).
- Q: Where does the row building live? → A: In a pure `src/rows.js` in `frontline-axi`, used by `bin/cli.mjs` and the app, with the CLI goldens proving it unchanged.
- Q: Which look? → A: archline's existing components and theme, as a placeholder.
- Q: Committed bundle? → A: No; the parity test runs the engine and `rows.js` as the app calls them.
- Q: The eventline rule text in the page chunk? → A: Fine for now; trimming it is a follow-up.
