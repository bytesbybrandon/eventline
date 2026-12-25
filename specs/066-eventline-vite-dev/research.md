# Research: dev server with live reload

## R1: Reload, not hot replacement

- **Decision**: send a full page reload for every change the plugin acts on, and return no modules to Vite's own update handling.
- **Rationale**: the site loads plain `<script>` files, not ES modules, so Vite has no module graph to hot swap; a spike reloaded the landing page in 123 ms.
- **Alternatives considered**: Vite's default handling, which reloads HTML but ignores changes to plain scripts and reloads twice for some files.

## R2: Running the build

- **Decision**: spawn `node <script>` as a child process, with the output inherited, and judge success by exit code 0.
- **Rationale**: a fresh process always sees the changed `lib/` files, with no require cache to clear; `build-site.js` already exits non-zero on failure.
- **Alternatives considered**: calling `build-site.js` in the server process, which would need cache busting of every `lib/` module.

## R3: Queue

- **Decision**: one flag for a running build and one for a pending build; a change during a build sets the pending flag, and when a build ends with the flag set, one more build starts.
- **Rationale**: any number of changes during a build need only one more build, since it reads every file again.
- **Alternatives considered**: debouncing by time, which still needs the queue when a build takes longer than the delay.

## R4: Which `site/` changes the build made

- **Decision**: `build-site.js` exports `OUTPUTS`, the paths it writes relative to `site/`; its writes use the same path constants and examples list, so the list is the source of the writes.
  While builds run, a change to an `OUTPUTS` path is the build's.
  When each build ends, the plugin records the mtime and size of every `OUTPUTS` file; a later event for one of them whose file still matches its record is a late event of the build and is ignored, and one that differs is a contributor's edit.
  Paths compare as `normalizePath(path.relative(site, file))`, so Windows separators match.
- **Rationale**: watcher events for the build's writes arrive after the child exits (a scratch run measured 4 reloads on the first build, and a reload after a failed build that wrote some outputs); the snapshot ties an event to the file's state, not to timing.
- **Alternatives considered**: a grace window after each build, which guesses a time and can still miss or swallow events; a copy of the list in the plugin, which could drift; ignoring all `site/` changes during a build, which loses a contributor's edit when the build fails.

## R4b: Loading OUTPUTS

- **Decision**: `createRequire(import.meta.url)('./build-site.js')` inside `live-reload.mjs`.
- **Rationale**: Vite bundles the config's static imports; a static import of `build-site.js` pulls `lib/` into the config bundle and breaks the kernel require, and the native loader would make `lib/` files config dependencies, so Vite restarts on a `lib/` change instead of calling the plugin; measured with `createRequire`, the config has no `lib/` dependency.
- **Alternatives considered**: a separate CommonJS module holding only `OUTPUTS`, which works too but adds a file `build-site.js` must import.

## R4c: Only the plugin reloads

- **Decision**: in `configureServer`, wrap the client environment's `hot.send` so a `full-reload` payload with a `path`, which only Vite sends, is dropped; the plugin keeps the original `send` for its own reloads, which carry no path.
- **Rationale**: Vite sends its own full reload for an `.html` change even when `hotUpdate` returns `[]` (measured 2 reloads per `index.html` edit, and one during a build).

## R5: Trailing slash

- **Decision**: a pre-middleware, added with `server.middlewares.use` at the start of `configureServer` so it runs before Vite's base middleware, takes a request path with no trailing slash that is the base without its slash or lies under the base, decodes it, resolves it under `site/`, checks that the result stays inside `site/`, and, when it is a directory holding `index.html`, answers 301 to the path with `/` and the query kept.
- **Rationale**: GitHub Pages does this; without it `/productline/eventline` and `/productline/eventline/app` answer 404; the containment check keeps `..` and encoded paths from reaching outside `site/` before any `stat`.
- **Alternatives considered**: `appType: 'spa'`, which would answer unknown paths with the landing page instead of 404.

## R6: Port and host

- **Decision**: `server: { port: 5173, host: 'localhost', strictPort: true }` in the config; the `vite` command line `--port` and `--host` override it.
- **Rationale**: decided at spec review; a moving port would break a bookmarked or previewed address silently.

## R7: Testing without the real build

- **Decision**: the plugin takes `{ script }`, default `scripts/build-site.js`; tests pass a stub that waits briefly, records each run in a file, and exits 0 or 1 by a flag file; the tests build a temporary folder with `site/` (both `index.html` files and an `OUTPUTS` file) and `lib/`, and a stub that writes `site/eventline.js` there; they count reloads by recording the payloads the plugin's `send` passes on, start the server with `server.port` 0 and strict port, and close every server in `after()`.
  One test loads the real `vite.config.mjs` with Vite's default loader and checks the base, port, host, strict port, `appType` and that no `configFileDependencies` entry is under `lib/`.
- **Rationale**: decided at spec review; keeps `npm test` and measure's coverage rerun fast.
- **Alternatives considered**: a browser in the tests, which the demo covers instead.
