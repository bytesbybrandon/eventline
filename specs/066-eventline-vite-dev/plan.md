# Implementation Plan: A dev server with live reload for the eventline site

**Branch**: `feat/eventline-vite-dev` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

`npm run dev` in `products/eventline` runs Vite with `products/eventline/vite.config.mjs`.
The config exports `devConfig({ script, site, lib })`, used by its default export and by the tests; it serves `site/` as a multi-page site at the base `pages.json` names, on port 5173 of `localhost` with strict port.
A small plugin in `scripts/live-reload.mjs` redirects directory paths, the base included, to their slash form before Vite's base middleware, watches `lib/`, queues runs of the build script, and sends the only full reloads: one per `site/` change, and one when the queue drains.
It drops Vite's own full reloads, holds back changes to the files the build writes while builds run, and recognises late watcher events for those files by an mtime and size snapshot taken when each build ends.
`scripts/build-site.js` gains one export, `OUTPUTS`, the files it writes in `site/`, built from the path constants and the examples list its own writes use.
The plugin loads it with `createRequire`, so Vite's config loader never follows it into `lib/`.
Tests start the server with a stub build script in a temporary folder and drive changes with `server.watcher.emit`.
`CONTRIBUTING.md` gains one line, through docs-steward.

## Technical Context

**Language/Version**: JavaScript, Node 22; the config and plugin are ES modules (`.mjs`) because Vite's API is ESM; `build-site.js` stays CommonJS.
**Primary Dependencies**: `vite` 8.4.5 as a devDependency of `products/eventline`, the version the root lockfile already holds for archline's app.
**Storage**: none.
**Testing**: `node --test` in `products/eventline/test/` (`dev-server.test.js`, new), run by `npm test` from the root; manual PR evidence for a busy port, unchanged build output and bundle sizes, and the unchanged `npm pack --dry-run` list.
**Target Platform**: a contributor's machine, in a terminal or an editor's preview; nothing ships.
**Project Type**: library plus CLI plus static site; this adds a dev tool only.
**Performance Goals**: a `site/` change reloads within a second; a `lib/` change reloads within a second of the build finishing; the tests finish in a few seconds and never run the real build.
**Constraints**: `lib/` untouched and pure; the npm package file list, the bundles and their sizes unchanged; docs one sentence per line, no em dashes.
**Scale/Scope**: one config, one plugin, one export, one test file, one doc line, `package.json` and the lockfile.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | no change under `lib/`; the plugin and config are outside the library path | pass |
| II. Model is the source of truth | no diagram change | pass |
| III. One implementation | `build-site.js` stays the only bundler; the dev server runs it, never a second bundler | pass |
| IV. Performance | bundles and sizes unchanged; no P0 function changes | pass |
| V. Generated docs | one hand-written line in `CONTRIBUTING.md`; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js` with no diff, a browser demo | pass |
| Additional Constraints | "no server in the product": the dev server is a devDependency tool and is not in the package or the site | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/066-eventline-vite-dev/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/dev-server.md
└── checklists/dev-server.md
```

### Source Code (repository root)

```text
products/eventline/vite.config.mjs          # devConfig({ script, site, lib }) and its default: root site/, base from pages.json, mpa, port 5173 localhost strict, the plugin
products/eventline/scripts/live-reload.mjs  # the plugin: slash redirect pre-middleware, lib/ watch, build queue, output snapshots, the only reloads
products/eventline/scripts/build-site.js    # path constants and EXAMPLES drive its writes and OUTPUTS, which it exports; output unchanged
products/eventline/package.json             # "dev": "vite"; devDependency vite ^8.4.5
package-lock.json                           # the devDependency line only
products/eventline/test/dev-server.test.js  # config, paths, reload and queue tests with a stub build script in a temp folder; OUTPUTS against the writes
CONTRIBUTING.md                             # one line, through docs-steward
.documentation/project.json                 # refreshed by docs-steward
```

**Structure Decision**: the plugin lives in `scripts/`, beside the build script it drives, and the config exports `devConfig` so the tests run the same config with a stub `script` and a temporary `site` and `lib`.
The plugin reads `OUTPUTS` with `createRequire(import.meta.url)('./build-site.js')` rather than an import, because Vite bundles a config's static imports, which pulls in `lib/` and breaks the kernel require, and with the native loader makes `lib/` files config dependencies, so a `lib/` change restarts the server instead of reaching the plugin.
`vite.config.mjs` sits at the product root, where `vite` finds it without flags, and is outside the package's `files`.

## Complexity Tracking

None.
