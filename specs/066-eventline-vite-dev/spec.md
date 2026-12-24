# Feature Specification: A dev server with live reload for the eventline site

**Feature Directory**: `specs/066-eventline-vite-dev`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Give the eventline site (`products/eventline/site`: the landing page and `app/`) a Vite dev server with live reload, started by `npm run dev` in `products/eventline`, so working on the site in a terminal or in an editor's preview gives the same live reload experience archline's Vite app already gives. A change in `site/` reloads the page; a change in `lib/` reruns `scripts/build-site.js` and then reloads. `build-site.js` stays the only bundler of the parser; the production build, the Pages workflow and the npm package do not change."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Edit the site and see it reload (Priority: P1)

A contributor runs `npm run dev` in `products/eventline`, opens the address it prints, and edits `site/index.html`, a stylesheet or a script in `site/app/`.
The open page reloads with the change, without a manual rebuild or refresh.

**Why this priority**: this is the whole ask: live reload while working on the landing page and the app.

**Independent Test**: Start the server, open the landing page and the app in Chromium, edit a file in `site/`, and watch the page reload with the change.

**Acceptance Scenarios**:

1. **Given** the server is running, **When** the contributor opens the printed address, **Then** the landing page loads at the live site's base path, `/productline/eventline/`, and `app/` below it loads the modeling app.
2. **Given** the landing page is open, **When** `site/index.html` changes, **Then** the page reloads and shows the change.
3. **Given** the app is open, **When** a CSS or JS file in `site/` changes, **Then** the page reloads and runs the changed file.

---

### User Story 2 - Edit the parser and see the site use it (Priority: P1)

A contributor changes a file in `products/eventline/lib/` while the server runs.
The server reruns `scripts/build-site.js`, which rewrites `site/eventline.js`, `site/format.js`, `site/diagrams.js` and its other outputs, and then the page reloads once on the new bundle.

**Why this priority**: the playground and the app run the real parser, so a parser change is only visible after a rebuild.

**Independent Test**: With the app open, add an export to `lib/index.js` and check that `window.eventline` has it after the reload.

**Acceptance Scenarios**:

1. **Given** the app is open, **When** a file in `lib/` changes, **Then** `build-site.js` runs once and the page reloads after it finishes.
2. **Given** a build is running, **When** another `lib/` file changes, **Then** one more build runs after it, and the page reloads only after the last one.
3. **Given** a `lib/` change that makes `build-site.js` fail, **When** it runs, **Then** the server prints the error, keeps running and does not reload, so the page keeps the last good build.

---

### Edge Cases

- `build-site.js` writes several files in `site/`; those writes must not each reload the page while the build runs.
- Opening the server's root, `/`, goes to the base path rather than showing an error.
- An address with no file below the base path answers 404 rather than the landing page, as GitHub Pages does.
- An editor's preview usually starts the dev command with its own port, as `npm run dev -- --port <n>`; that must work.
- Links that leave the eventline site, such as `docs/`, which the docs site serves on the live site, are not served by this server.

## Clarifications

### Session 2026-12-24

- Q: Which port does the server use? → A: Vite's default, 5173; `--port` overrides it, which is what an editor's preview passes.
- Q: Does the server serve the docs site or the rest of the Pages tree? → A: No; only `products/eventline/site`, as scoped.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `npm run dev` in `products/eventline` MUST start a Vite dev server whose root is `products/eventline/site` and whose base is the `root` value of `pages.json`, so every page has the same address below the base as on the live site.
- **FR-002**: The server MUST serve the landing page and `app/` as separate pages of a multi-page site, and MUST answer 404 for a path with no file.
- **FR-003**: A change, addition or removal of any file in `site/` MUST make every open page reload.
- **FR-004**: A change, addition or removal of a file in `lib/` MUST run `node scripts/build-site.js` and, when it succeeds, reload every open page once after it finishes; while it runs, changes in `site/` MUST NOT reload the page, and further `lib/` changes MUST queue exactly one more build.
- **FR-005**: When `build-site.js` fails, the server MUST print its output, keep running and not reload.
- **FR-006**: `scripts/build-site.js` MUST remain the only bundler of `lib/` for the browser and MUST NOT change; the production site, `scripts/build-pages.js` and the Pages workflow MUST NOT change.
- **FR-007**: Vite MUST be a devDependency of `products/eventline` only, and the file list of `npm pack --dry-run` in `products/eventline` MUST stay the same.
- **FR-008**: `CONTRIBUTING.md` MUST say how to start the dev server and what reloads, in one sentence per line with no em dashes.

### Key Entities

- **Dev server config**: `products/eventline/vite.config.mjs`, which holds the root, the base read from `pages.json`, and the reload plugin.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In Chromium, a change to a file in `site/` reloads the open page with the change, and a change to a file in `lib/` reloads it after a rebuild, with the new code in `window.eventline`.
- **SC-002**: After reverting both edits, `node scripts/build-site.js` leaves no diff in `site/`.
- **SC-003**: The gzip sizes of `site/eventline.js`, `site/diagrams.js` and `site/format.js` are the same before and after the change.
- **SC-004**: `npm test` from the root passes, including a test that starts the server and loads the landing page and the app at the base path.
- **SC-005**: The `npm pack --dry-run` file list of `products/eventline` is the same before and after.

## Assumptions

- The Vite version is the one the root lockfile already holds for archline's app, so the lockfile only gains the new devDependency entry.
- A page reload, rather than hot module replacement, is enough: the site's scripts are plain files, not ES modules.
