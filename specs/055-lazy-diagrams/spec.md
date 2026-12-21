# Feature Specification: Load diagram kinds on demand to free the site bundle budget

**Feature Directory**: `specs/055-lazy-diagrams`

**Created**: 2026-12-20

**Status**: Approved

**Input**: User description: "Issue #196 (https://github.com/bytesbybrandon/eventline/issues/196): the landing page loads one script, `site/eventline.js`, and `test/site.test.js` keeps it under a gzip budget that went from 60,000 to 64,000 (#157) and to 66,000 (#34); flows left 97 bytes free (65,903). Keep in `site/eventline.js` only what the landing page needs on first load: the parser, the checks the playground runs, and the event model board. Move the other diagram kinds (context, containers, data flow, deployment, context map and flow) into files that load the first time their tab is opened, the way `site/format.js` loads for the formatter (#30). The library path from `lib/index.js` is unchanged for npm users; only the site bundling changes."

Acceptance on the issue: measure first; every tab in the playground and the modeling app still draws the same output, and links between diagrams still work across a lazy load; the page makes no request for a diagram file until its tab is opened (amended in Clarifications: or links are turned on, or a model's `@link` names a non-board diagram), and a failed load shows an error in place of the diagram; `site/eventline.js` drops well below the limit, with a new budget for it and a budget for each split file in `test/site.test.js`, lowering the main limit if the saving allows; each split file has a freshness test like `site/eventline.js` and `site/format.js`.

## Measurements

Measured on `main` at 3ef7022 with the test's own method, `zlib.gzipSync` of the whole file, by rebuilding `site/eventline.js` with the bundler in `scripts/build-site.js` once per row with that part replaced by an empty stub.
Each row is the part's marginal cost: rows overlap (a helper shared by two parts counts in neither), so they do not add up to the total.
`site/eventline.js` on `main` is 214,298 bytes raw and 65,903 bytes gzip; a rebuild gives the same 65,903.

| Part | gzip bytes it adds |
|---|---:|
| context diagram builder (`system.js` `people`, `context`) | 341 |
| containers diagram builder (`system.js` `workersOf`, `containers`) | 615 |
| data flow diagram builder (`system.js` `recorderIndex`, `inlineFeeds`, `dataflow`) | 608 |
| deployment diagram builder (`system.js` `boundaryIndex` to `regionWorkers`, `deployment`) | 905 |
| context map builder (`system.js` `contextMap`) | 327 |
| flow diagram builder (`lib/diagram/flow.js`) | 302 |
| all six of those builders together | 3,528 |
| graph drawing the six share (`svg.js` `layoutLayered` and `renderGraph`, `layout.js`) | 1,656 |
| Mermaid and DOT export (`lib/diagram/export.js`) | 995 |
| links between diagrams (`links.js` `linkMap`, `sourceRanges`) | 1,531 |
| event model board builder (`board.js`) | 5,729 |
| event model board geometry (`geometry.js`) | 5,235 |
| event model board drawing (`svg.js` `renderBoard`, `legendItems`) | 1,253 |
| flow resolution and paths (`lib/flows.js`) | 1,049 |
| flow checks (`lib/rules/flows.js`) | 292 |
| rule catalogue (`lib/rules/catalogue.js`) | 11,369 |
| the catalogue's bad and good examples alone (38 pairs) | 1,965 |
| parser (`lib/parser.js`) | 9,239 |

A working prototype of the split this spec requires (a scratch copy, not on this branch) gives these whole-file sizes, gzip:

| Variant | `site/eventline.js` | split file |
|---|---:|---:|
| `main` today | 65,903 | none |
| six builders, graph drawing and export split out (chosen) | 60,093 | 7,384 |
| the same with export kept in `site/eventline.js` | 61,085 | about 6,400 |
| the same with graph drawing kept in `site/eventline.js` | 61,655 | about 5,800 |

In the prototype, every kind in every example and in a model with `@link` drew byte for byte as `lib/` does in SVG, Mermaid and DOT with links on and off once the split file had loaded, and `check()` gave the same findings in every profile.
Before the split file loads, the event model board without links draws; everything else listed in FR-005 needs the split file.

The catalogue (11,369) is the largest part outside the parser, and its examples alone are 1,965; trimming it is out of scope here and noted as a possible follow-up.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The landing page loads less (Priority: P1)

A visitor opens the landing page and edits the playground model on the event model board.
The page loads a smaller `site/eventline.js` than today and no diagram file at all.

**Why this priority**: the issue exists to stop the first-load script from growing with every diagram feature.

**Independent Test**: Load the landing page in a real browser, edit the model on the board, and list the scripts the page requested.

**Acceptance Scenarios**:

1. **Given** the landing page with the board tab, links off and a model with no `@link` to a non-board diagram, **When** the visitor scrolls to the playground and edits the model, **Then** the page requests `site/eventline.js` and never requests the diagram file.
2. **Given** the built site, **When** `test/site.test.js` runs, **Then** `site/eventline.js` is at or under its new budget (FR-010) and the test fails above it.

---

### User Story 2 - Every other tab draws the same, after one load (Priority: P1)

A modeler opens the containers tab in the playground or the modeling app.
The diagram file loads once, the diagram appears, and it is the same SVG the CLI draws; later tabs draw at once.

**Why this priority**: the split must not change a single drawn byte.

**Independent Test**: In a browser, open each non-board tab in turn on a model that can draw all seven kinds, and compare each SVG with `lib/` rendering the same model.

**Acceptance Scenarios**:

1. **Given** the playground on the board tab, **When** the modeler opens the containers tab for the first time, **Then** the page requests the diagram file once, shows that the diagram is loading in place of it, and then draws the diagram identical to `render(model, 'containers', 'svg', theme, opts)` from `lib/`.
2. **Given** the diagram file has loaded, **When** the modeler opens any other tab, **Then** no further diagram request is made and the tab draws at once.
3. **Given** an address that opens a non-board tab directly (`#play=...&d=deployment`), **When** the page loads, **Then** it loads both files and draws the deployment diagram.
4. **Given** a non-board tab is open, **When** the modeler downloads the SVG, **Then** the file is the diagram as the CLI writes it, as today.
5. **Given** the modeling app's practice review, **When** the modeler picks a non-board kind for the two side-by-side boards, **Then** both draw after one load.

---

### User Story 3 - Links between diagrams still work (Priority: P1)

A modeler turns links on, on the board, and follows a box to the containers diagram and back.

**Why this priority**: links are derived from every diagram's boxes, so they reach the split code even from the board.

**Independent Test**: In a browser, turn links on, on the board, follow a link to another diagram, and compare the links with `lib/`.

**Acceptance Scenarios**:

1. **Given** the board with links off, **When** the modeler turns links on, **Then** the diagram file loads (FR-005), and the board draws with the same link targets `lib/` gives.
2. **Given** links on, **When** the modeler follows a link to the containers diagram, **Then** the containers tab opens on the linked box.
3. **Given** a model with `@link(to="containers", node="view:Orders")`, **When** the playground checks it, **Then** the findings equal `check()` from `lib/`, including any `link-target` warning.

---

### User Story 4 - A failed load says so (Priority: P2)

A modeler on a flaky connection opens the deployment tab and the diagram file fails to load.

**Why this priority**: a silent blank board would look like a bug in the model.

**Independent Test**: In a browser, block the diagram file, open a non-board tab, then unblock it and open the tab again.

**Acceptance Scenarios**:

1. **Given** the diagram file cannot be fetched, **When** the modeler opens a non-board tab, **Then** an error in place of the diagram says it did not load and to check the connection and try again, and the event model board, the editor and the checks keep working.
2. **Given** a failed load, **When** the modeler opens a non-board tab again with the connection back, **Then** the page tries the load again and draws.

---

### Edge Cases

- The modeler switches tabs while the diagram file is loading: when it arrives, the tab open at that moment is drawn, never the one that started the load.
- Two playgrounds or a playground and a practice review on one page: the file loads once.
- A page that has already put `window.eventlineDiagrams` in place (a test, or a page that loads the file with its own script tag): no second load, as `loadEventline` does for `window.eventline`.
- A model the board cannot draw (nothing drawable) or that does not parse: no diagram load, as today nothing is drawn.
- A tab that is disabled because the model cannot draw it (no regions, no contexts, no flows): no load.
- A model with `@link` to the board only, `@link(to="eventmodel", ...)`, or with `url=` only: `check()` needs no split file.
- `window.eventline.render` called directly for a non-board kind, or for Mermaid or DOT, before the file loads: it throws an Error with `code` `NOT_LOADED` and a plain message, never a wrong result.

## Clarifications

### Session 2026-12-20

- Q: One split file or one file per diagram kind? → A: One file, `site/diagrams.js`, for all six non-board kinds.
- Q: Besides opening a non-board tab, turning links on and checking a model with an `@link` to a non-board diagram need the diagram code. When does the page load it? → A: Also in those two cases; the outputs stay identical, and the acceptance reads "the page requests no diagram file until a non-board tab is opened, links are turned on, or a model's `@link` names a non-board diagram".
- Q: The graph drawing the six kinds share lives in `lib/diagram/svg.js` beside the board drawing. How is it split? → A: Move `layoutLayered` and `renderGraph` unchanged into a new `lib/diagram/graph.js`, with `svg.js` exporting the helpers they use; this `lib/` change is approved, with `node scripts/bench.js` before and after.
- Q: Does Mermaid and DOT export leave `site/eventline.js`? → A: Yes, it moves to `site/diagrams.js`; `window.eventline.render` to Mermaid or DOT throws `NOT_LOADED` until that file has loaded.
- Q: What are the new budgets? → A: `site/eventline.js` at or under 62,000 bytes gzip and `site/diagrams.js` at or under 8,500; the constitution's Principle IV is amended from 66 kB to 62 kB (a MINOR version).

## Requirements *(mandatory)*

### Functional Requirements

#### Bundles

- **FR-001**: `scripts/build-site.js` MUST write a second script, `site/diagrams.js`, minified with the same terser options and a banner of its own.
  Every module of `lib/diagram/` has exactly one home:

  | Module | Home |
  |---|---|
  | `system.js` (the five system builders) | `site/diagrams.js`; `site/eventline.js` has a stub (FR-002) |
  | `flow.js` (the flow builder) | `site/diagrams.js` only, reached from `system.js` |
  | `graph.js` (`layoutLayered`, `renderGraph`, FR-015) | `site/diagrams.js`; `site/eventline.js` has a stub |
  | `layout.js` (the layering `layoutLayered` uses) | `site/diagrams.js` only, reached from `graph.js` |
  | `export.js` (Mermaid and DOT) | `site/diagrams.js`; `site/eventline.js` has a stub |
  | `board.js`, `geometry.js`, `svg.js` (the board) | `site/eventline.js` only |
  | `kinds.js`, `links.js`, `index.js` | `site/eventline.js` only |

- **FR-002**: `site/eventline.js` MUST replace exactly three modules with stubs: `lib/diagram/system.js`, `lib/diagram/graph.js` and `lib/diagram/export.js`.
  Each stub exports the same names as the module it replaces; each exported function calls the real one in `site/diagrams.js` once that file has loaded and, before that, throws an Error with `code` `NOT_LOADED` and the message `The diagram file has not loaded yet.`
  The stubs go in the main bundle's own externals map, never in the global `STUBS` map, which every bundle gets, so `site/diagrams.js` keeps the real modules.
  `entryOf` in `lib/diagram/links.js` already rethrows every code it does not skip, so a `NOT_LOADED` from a stub reaches the caller of `check()`, `render()` or `linkMap()` and never becomes a missing diagram.
  Before the load, `render()` for a non-board kind, for the board with links on, or to Mermaid or DOT throws `NOT_LOADED`; after the load, a kind the model cannot draw throws the kind's own code (`NO_REGIONS`, `NO_CONTEXTS`, `NO_FLOWS`), as `lib/` does.
- **FR-003**: Code that both files need MUST be bundled once, in `site/eventline.js`.
  `bundle()` in `scripts/build-site.js` gains one option: the bundle publishes chosen modules by their path relative to `products/eventline` on one window global, `window.eventline.modules` (for example `window.eventline.modules['lib/model.js']`).
  `site/eventline.js` publishes exactly six: `lib/model.js`, `lib/summary.js`, `lib/keywords.js`, `lib/flows.js`, `lib/diagram/svg.js` and `lib/diagram/geometry.js`.
  `site/diagrams.js` resolves each of those six to `window.eventline.modules[...]` through its own per-bundle externals map, the mechanism `site/format.js` uses (#30), so it holds no second copy of any of them and never reaches `lib/diagram/board.js`.
  The split's entry is `scripts/diagrams-entry.js`, outside the npm package, and it exports what the three stubs forward to: `BUILDERS`, `short` and `subtitle` from `system.js`, `toMermaid` and `toDot` from `export.js`, and `renderGraph` from `graph.js`; the `system.js` stub's `BUILDERS` holds one forwarding wrapper per kind (`context`, `containers`, `dataflow`, `deployment`, `contextmap`, `flow`).
  No loader framework, no module format and no new dependency are added.
- **FR-004**: The library path from `lib/index.js` and the npm package MUST behave exactly as today for Node users: same exports, same outputs, no new runtime dependency, no file or network access; the only `lib/` change is the move of `layoutLayered` and `renderGraph` into `lib/diagram/graph.js` (FR-015).

#### When the page loads the split file

- **FR-005**: The page MUST request the split file only when a call needs it: drawing a non-board kind, drawing the board with links on, or checking a model with an `@link` that names a non-board diagram.
  It MUST NOT request it for the board with links off and no such `@link`, for a model that does not parse or has nothing to draw, or for a tab that is disabled.
- **FR-006**: One loader in `site/playground.js` MUST own the split file for the whole page:
  - at most one load is in flight at a time, and every caller waiting on it shares that one load;
  - a page that already has the split file (`window.eventlineDiagrams` set, by an earlier load or by a script tag of its own) never loads it again;
  - one script element is added to the document head, resolved against the same `base` as `site/eventline.js` (`''` on the landing page, `'../'` in the modeling app);
  - after a failed load, there is no timer: a `drawBoard` that comes from an edit never retries, and every other caller that needs the file retries at once: any other `drawBoard` trigger (a tab click, the links toggle, a profile click, a hash change, `setTheme`, `setView`, the first load), `drawStatic` and `findings()`;
  - the edit path tells itself apart with one boolean, passed from `setText`, which already knows `fromUser`; a test pins the rule without timers.
- **FR-007**: Every page caller of `render()` and `check()` MUST tell `NOT_LOADED` apart from every other error, and on `NOT_LOADED` start the load and draw again when it finishes, drawing the tab, view and model current at that moment:
  - `drawBoard` (the playground, on the landing page and in the modeling app) catches `render()` and `check()` separately (FR-008);
  - the SVG download, on `NOT_LOADED`, shows `Loading the diagram…` in the status line, starts the load, and downloads once the file arrives (or shows the failure text in the status line);
  - `drawStatic` (the practice review's two boards) waits for the load and draws; it resolves `false` for a model that cannot be drawn and `null` when the diagram file did not load, and the review shows a different message for each;
  - on a non-board tab, while the file loads or after it failed, the checks still run and list their findings;
  - the practice review's `findings()` becomes async: it waits for the load and checks, and reports a parse error only when the model does not parse; its call site in `showReview` (`site/app/practice-ui.js`, `const list = findings(model.text)`) awaits it.
- **FR-008**: In `drawBoard`:
  - when `render()` throws `NOT_LOADED` (a non-board tab, or the board with links on, where the whole board waits), the board area shows `Loading the diagram…` until the file arrives, then the diagram; on a failed load it shows `Couldn't load the diagram file. Check your connection and try again.` in place of the diagram;
  - when `render()` succeeds and `check()` throws `NOT_LOADED` (the board with links off and a model with an `@link` to a non-board diagram), the board stays drawn and the findings list shows one line, `Loading link checks…`, replaced by the real findings when the file arrives, or by `Couldn't load the diagram file; link checks skipped.` on a failed load;
  - the editor, the board with links off and the checks of a model without such an `@link` never wait for or depend on the split file.
- **FR-009**: The event model board's edit loop with links off MUST stay synchronous and make no new call per edit beyond today's; the P0 budget of `mount` is unchanged.
  `drawBoard` changes (FR-007, FR-008), and its edit loop is covered by the edit-loop test, which measures the board path without links before and after.

#### Budgets and freshness

- **FR-010**: `test/site.test.js` MUST hold `site/eventline.js` at or under 62,000 bytes gzip and `site/diagrams.js` at or under 8,500, each measured as `zlib.gzipSync` of the whole file.
- **FR-011**: The split file MUST have a freshness and equivalence test like those of `site/eventline.js` and `site/format.js`.
  It loads `site/eventline.js` then `site/diagrams.js` in `node:vm`; for every kind of every playground example and of a fixture that declares both an `@link` to a non-board diagram and a flow (so the flow builder runs), it MUST render byte for byte as `lib/` does in SVG, Mermaid and DOT with links on and off, a kind the model cannot draw MUST throw the same error code from both, and `check()` MUST equal `lib/` in every profile.
  The test names `node scripts/build-site.js` in its failure message.
- **FR-012**: Tests MUST pin:
  - that `site/eventline.js` alone draws the board without links for every example, and throws `NOT_LOADED` for a non-board kind, for the board with links on, and for Mermaid or DOT;
  - which modules each bundle holds: `bundle()` returns, beside its code, the paths of the modules it bundled and of those it took as externals, and the test asserts that `site/diagrams.js` bundled exactly its own modules (`system.js`, `flow.js`, `graph.js`, `layout.js`, `export.js` and its entry) and took the six shared modules as externals, with no `board.js` and no shared module bundled, and that `site/eventline.js` took `system.js`, `graph.js` and `export.js` as stubs and bundled none of the split's modules.
- **FR-013**: The budget text MUST match the new numbers in `PERFORMANCE-STANDARDS.md` (Bundle budget and the measurements table), `docs/ARCHITECTURE.md`, the constitution's Principle IV (66 kB to 62 kB, a MINOR version with its sync report), and `scripts/bench.js` MUST print the split file's size beside `site/eventline.js`.
- **FR-014**: No P0 function in `lib/` changes its body; the FR-015 move keeps `layoutLayered` and `renderGraph` byte for byte apart from where their helpers come from, and `node scripts/bench.js` runs before and after with both tables in the PR.
  The page's `drawBoard` is covered by FR-009, not by this requirement.
- **FR-015**: `layoutLayered` and `renderGraph` MUST move unchanged from `lib/diagram/svg.js` into a new `lib/diagram/graph.js`; `svg.js` exports the helpers they use and `lib/diagram/index.js` takes `renderGraph` from `graph.js`.

### Key Entities

- **Main bundle** (`site/eventline.js`): the parser, `check()`, the event model board, links and flow paths, the three stubs, and the six shared modules it publishes on `window.eventline.modules`.
- **Split file** (`site/diagrams.js`, `window.eventlineDiagrams`): `system.js`, `flow.js`, `graph.js`, `layout.js` and `export.js`, using the main bundle's six shared modules.
- **Diagram loader** (in `site/playground.js`): loads the split file once per page, one load at a time, and after a failure retries on the next call that needs it, except an edit.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `site/eventline.js` is at or under 62,000 bytes gzip (the prototype measured 60,093, down from 65,903).
- **SC-002**: A real-browser run of the landing page with the board and links off shows no request for the split file; opening a non-board tab shows exactly one.
- **SC-003**: The freshness test compares at least every kind of every playground example in three formats with links on and off, with zero differences.
- **SC-004**: `npm test` passes from the root with no golden regenerated.

## Assumptions

- The site build and the tests are the only producers and judges of `site/*.js`; GitHub Pages serves `site/` as files, so a second script needs no server change.
- The docs site does not load `site/eventline.js`, so it is unaffected.
- No version bump in this PR; the release note goes in the PR body.
- After a deploy, a browser may briefly hold a cached old `site/eventline.js` beside a new `site/diagrams.js`; the risk is low because GitHub Pages caches for minutes, and a reload fixes it, so no version query is added.
- The catalogue's size is out of scope and noted as a follow-up.
