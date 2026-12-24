# Feature Specification: A dev server with live reload for the eventline site

**Feature Directory**: `specs/066-eventline-vite-dev`

**Created**: 2026-12-24

**Status**: Approved 2026-12-24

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

1. **Given** the app is open and no build is running, **When** a file in `lib/` changes, **Then** one build runs, and the page reloads once after it succeeds.
2. **Given** a build is running, **When** one or more `lib/` files change, **Then** exactly one more build runs after it, and the page reloads once when that last build succeeds.
3. **Given** a `lib/` change that makes the last build fail, **When** the queue drains, **Then** the server prints the error, keeps running and does not reload, so the page keeps the last good build.
4. **Given** a build is running, **When** the contributor edits a `site/` file that `build-site.js` does not write, **Then** the page reloads once when the queue drains, whether the last build succeeded or failed.

---

### Edge Cases

- `build-site.js` writes several files in `site/`; those writes must not reload the page by themselves.
- `site/playground.js` is both a contributor's file and one `build-site.js` writes (its `HEAD` line); during a build its changes count as the build's, so an edit to it during a failed build does not reload until it changes again.
- Opening the server's root, `/`, goes to the base path rather than showing an error.
- A directory address without its trailing slash, such as `/productline/eventline/app`, redirects to the slash form, as GitHub Pages does.
- When the port is busy, the server stops with a clear message and never moves to another port.
- An address with no file below the base path answers 404 rather than the landing page, as GitHub Pages does.
- A different port or host is set with `npm run dev -- --port <n>` or `-- --host <h>`.
- Links that leave the eventline site, such as `docs/`, which the docs site serves on the live site, are not served by this server.

## Clarifications

### Session 2026-12-24

- Q: Which port and host does the server use? → A: Port 5173 on `localhost`, with strict port so a busy port fails with a clear message and never moves; `--port` and `--host` override them.
- Q: How do builds, failures and contributor edits during a build combine? → A: Builds queue with at most one pending; when the queue drains the page reloads once if the last build succeeded, and not if it failed; a contributor's edit to a `site/` file the build does not write still reloads once when the queue drains, whatever the result.
- Q: How do tests drive the reload behavior without running the real build? → A: The plugin takes the build script path, `scripts/build-site.js` by default, so tests pass a small stub script that succeeds or fails on demand.
- Q: Where does the list of files the build script writes live? → A: Once, in `scripts/build-site.js`, which exports it; the reload plugin imports it, so nothing can drift, and a unit test checks the export without running the build.
- Q: Does the server serve the docs site or the rest of the Pages tree? → A: No; only `products/eventline/site`, as scoped.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `npm run dev` in `products/eventline` MUST start a Vite dev server whose root is `products/eventline/site` and whose base is the `root` value of `pages.json`, so every page has the same address below the base as on the live site.
  It MUST listen on port 5173 on `localhost` with strict port, so a busy port stops the server with a clear message instead of moving it; `--port` and `--host` MUST override both.
- **FR-002**: The server MUST serve the landing page and `app/` as separate pages of a multi-page site, MUST answer 404 for a path with no file, and MUST redirect a directory path without its trailing slash, the base itself included, to the slash form.
- **FR-003**: With no build running, a change, addition or removal of any file in `site/` MUST make every open page reload exactly once, `.html` files included.
- **FR-004**: A change, addition or removal of a file in `lib/` MUST run the build script, `scripts/build-site.js`.
  Builds queue: while one runs, further `lib/` changes leave at most one build pending.
  While the queue is not empty, changes to the files the build script writes (`twitter-pure.dsl`, `assets/eventmodel.svg`, `examples/*.dsl`, `eventline.js`, `format.js`, `diagrams.js` and `playground.js`, as `scripts/build-site.js` exports them) MUST NOT reload the page.
  A change to one of those files that arrives after the queue drains, and leaves the file as the last build left it, is the build's and MUST NOT reload the page either.
  When the queue drains, the page MUST reload once if the last build succeeded, or if any other `site/` file changed while the queue was busy.
- **FR-005**: When the last build fails, the server MUST print its output and keep running, and MUST NOT reload unless a contributor's `site/` edit made during the builds requires it under FR-004.
- **FR-006**: `scripts/build-site.js` MUST remain the only bundler of `lib/` for the browser, and its output MUST NOT change; its only change is to export the list of files it writes in `site/`, which its own writes use and the reload plugin imports.
  The production site, `scripts/build-pages.js` and the Pages workflow MUST NOT change.
- **FR-007**: Vite MUST be a devDependency of `products/eventline` only, and the file list of `npm pack --dry-run` in `products/eventline` MUST stay the same.
- **FR-008**: The root `CONTRIBUTING.md` MUST gain one line saying how to start the dev server and what reloads, with no em dashes, made through the docs-steward skill in maintain mode, which also refreshes `.documentation/project.json`.
- **FR-009**: The reload plugin MUST take the build script path, the site folder and the lib folder as options, defaulting to `scripts/build-site.js`, `site/` and `lib/`, so tests can use a stub script that succeeds or fails on demand in a temporary folder.
  `vite.config.mjs` MUST export a function that builds the config from those options, which its default export and the tests both use, and loading it MUST NOT make any `lib/` file a config dependency.

### Key Entities

- **Dev server config**: `products/eventline/vite.config.mjs`, which holds the root, the base read from `pages.json`, and the reload plugin.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In Chromium, a change to a file in `site/` reloads the open page with the change, and a change to a file in `lib/` reloads it after a rebuild, with the new code in `window.eventline`.
- **SC-002**: After reverting both edits, `node scripts/build-site.js` leaves no diff in `site/`.
- **SC-003**: The gzip sizes of `site/eventline.js`, `site/diagrams.js` and `site/format.js` are the same before and after the change.
- **SC-004**: `npm test` from the root passes, with tests that start the server on a free port with strict port and a stub build script in a temporary folder, and show that:
  the real config loads with base, port 5173, `localhost`, strict port and multi-page mode, and no `lib/` file among its dependencies;
  the landing page and the app load at the base path, `/` redirects to the base, the base and `app` without the slash redirect to the slash form, and a missing file answers 404;
  driving changes with `server.watcher.emit`, a `site/` change, addition or removal, `.html` included, gives exactly one reload;
  one `lib/` change gives one build and one reload, even when the stub writes a build output;
  changes during a build give exactly one more build;
  a failed build that writes a build output gives no reload and the server stays up;
  a contributor's `site/` edit during a failed build gives one reload;
  and `OUTPUTS` matches every file `build-site.js` writes.
  No test runs the real `build-site.js`.
- **SC-005**: The `npm pack --dry-run` file list of `products/eventline` is the same before and after.

## Assumptions

- The Vite version is the one the root lockfile already holds for archline's app, so the lockfile only gains the new devDependency entry.
- A page reload, rather than hot module replacement, is enough: the site's scripts are plain files, not ES modules.
