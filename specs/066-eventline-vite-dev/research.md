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

- **Decision**: `build-site.js` exports `OUTPUTS`, the paths it writes relative to `site/`, and uses it for its own writes; the plugin imports it and treats a change to one of those paths, while the queue is busy, as the build's.
- **Rationale**: one list, so a new output cannot be missed; decided at spec review.
- **Alternatives considered**: a copy of the list in the plugin, which could drift; ignoring all `site/` changes during a build, which loses a contributor's edit when the build fails.

## R5: Trailing slash

- **Decision**: a middleware added before Vite's own redirects a request under the base with no trailing slash, whose path is a directory in `site/` holding `index.html`, to the same path with `/` and the query kept, with status 301.
- **Rationale**: GitHub Pages does this, and without it `/productline/eventline/app` answers 404 in Vite's multi-page mode.
- **Alternatives considered**: `appType: 'spa'`, which would answer unknown paths with the landing page instead of 404.

## R6: Port and host

- **Decision**: `server: { port: 5173, host: 'localhost', strictPort: true }` in the config; the `vite` command line `--port` and `--host` override it.
- **Rationale**: decided at spec review; a moving port would break a bookmarked or previewed address silently.

## R7: Testing without the real build

- **Decision**: the plugin takes `{ script }`, default `scripts/build-site.js`; tests pass a stub that waits briefly, records each run in a file, and exits 0 or 1 by a flag file; tests count reloads by wrapping the client environment's `hot.send`, and start the server on a free port found first with `net`, with strict port.
- **Rationale**: decided at spec review; keeps `npm test` and measure's coverage rerun fast.
- **Alternatives considered**: a browser in the tests, which the demo covers instead.
