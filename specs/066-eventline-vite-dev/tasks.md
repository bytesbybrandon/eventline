# Tasks: A dev server with live reload for the eventline site

**Input**: `specs/066-eventline-vite-dev/`
**Tests**: in `products/eventline/test/dev-server.test.js`, requested by SC-004; written before the code they test.

## Phase 1: Setup

- [X] T001 Record `npm test`, the `npm pack --dry-run` file list and the gzip sizes of `site/eventline.js`, `site/diagrams.js` and `site/format.js` before changes
- [X] T002 Add `"dev": "vite"` and the devDependency `vite` `^8.4.5` in `products/eventline/package.json`, and the matching line in `package-lock.json`

## Phase 2: Foundational

- [X] T003 Test: `OUTPUTS` equals the destinations of every `writeFileSync` and `copyFileSync` in `main()` of `products/eventline/scripts/build-site.js`, in `products/eventline/test/dev-server.test.js`
- [X] T004 Name each output path as a constant, write through one helper, and export `OUTPUTS` (data-model.md `OUTPUTS`) in `products/eventline/scripts/build-site.js`; check `node scripts/build-site.js` leaves no diff
- [X] T005 Test: the real config, loaded with Vite's default loader, has the `pages.json` base, port 5173, host `localhost`, strict port, `appType` `mpa`, and no `configFileDependencies` entry under `lib/`, in `products/eventline/test/dev-server.test.js`
- [X] T006 Write `devConfig({ script, site, lib })` and its default export in `products/eventline/vite.config.mjs`, and the plugin shell `liveReload({ script, site, lib })` that loads `OUTPUTS` with `createRequire` in `products/eventline/scripts/live-reload.mjs`

## Phase 3: User Story 1 - Edit the site and see it reload (P1)

- [X] T007 [US1] Tests, on a temp folder and `server.port` 0 with strict port, servers closed in `after()`: the landing page and `app/` load at the base; `/` redirects to the base; the base and `app` without the slash answer 301 to the slash form with the query kept; a missing file and an encoded `..` path answer 404; a `site/` change, addition and removal, and an `.html` change, each give exactly one reload, in `products/eventline/test/dev-server.test.js`
- [X] T008 [US1] Add the slash redirect pre-middleware with the containment check, wrap the client `hot.send` to drop Vite's `full-reload` payloads with a `path`, and reload once per `site/` change with paths compared by `normalizePath(path.relative(site, file))`, in `products/eventline/scripts/live-reload.mjs`

## Phase 4: User Story 2 - Edit the parser and see the site use it (P1)

- [X] T009 [US2] Tests with a stub that sleeps, records each run, writes `site/eventline.js` and exits by a flag file: one `lib/` change gives one build and one reload; changes during a build give exactly one more build; a failed build that writes an output gives no reload and the server stays up; a contributor's `site/` edit during a failed build gives one reload; a late event for an output that matches the snapshot gives none, in `products/eventline/test/dev-server.test.js`
- [X] T010 [US2] Watch `lib/`, run the build as a child process, and keep data-model.md `Plugin state.building`, `Plugin state.pending`, `Plugin state.edited`, `Plugin state.ok` and `Plugin state.snapshot` with the transitions in data-model.md, in `products/eventline/scripts/live-reload.mjs`

## Phase 5: Polish

- [ ] T011 Add one line on `npm run dev` to `CONTRIBUTING.md` and refresh `.documentation/project.json` through docs-steward maintain mode, after the owner approves the plan
- [ ] T012 Run `node scripts/build-site.js` (no diff), `npm test` from the root, the measure commands from CI, the pack list and bundle sizes, a busy port check, and the quickstart in Chromium with reload counts

## Dependencies

- T001 and T002 first; T003 before T004; T004 before T006; T005 before T006; T006 before T008 and T010; each test task before its implementation; T011 and T012 last.
- US1 and US2 share `live-reload.mjs`, so they run in order.

## Parallel examples

- T003 and T005 touch the same test file, so they run in sequence; no `[P]` tasks.

## Strategy

MVP is User Story 1: serving and reloading `site/`; User Story 2 adds the rebuild.

Totals: 12 tasks; US1 2, US2 2, setup, foundational and polish 8; no parallel tasks; MVP US1.
