# Implementation Plan: A dev server with live reload for the eventline site

**Branch**: `feat/eventline-vite-dev` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

`npm run dev` in `products/eventline` runs Vite with `products/eventline/vite.config.mjs`.
The config serves `site/` as a multi-page site at the base `pages.json` names, on port 5173 of `localhost` with strict port.
A small plugin in `scripts/live-reload.mjs` redirects directory paths to their slash form, watches `lib/`, queues runs of the build script, holds back reloads for the files the build writes, and sends one full reload when the queue drains.
`scripts/build-site.js` gains one export, `OUTPUTS`, the files it writes in `site/`, which its own writes use and the plugin imports.
Tests start the server with a stub build script and drive changes with `server.watcher.emit`.
`CONTRIBUTING.md` gains one line, through docs-steward.

## Technical Context

**Language/Version**: JavaScript, Node 22; the config and plugin are ES modules (`.mjs`) because Vite's API is ESM; `build-site.js` stays CommonJS.
**Primary Dependencies**: `vite` 8.4.5 as a devDependency of `products/eventline`, the version the root lockfile already holds for archline's app.
**Storage**: none.
**Testing**: `node --test` in `products/eventline/test/` (`dev-server.test.js`, new), run by `npm test` from the root.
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
products/eventline/vite.config.mjs          # root site/, base from pages.json, mpa, port 5173 localhost strict, the plugin
products/eventline/scripts/live-reload.mjs  # the plugin: trailing slash redirect, lib/ watch, build queue, reloads; option `script`
products/eventline/scripts/build-site.js    # exports OUTPUTS, used by its own writes; output unchanged
products/eventline/package.json             # "dev": "vite"; devDependency vite ^8.4.5
package-lock.json                           # the devDependency line only
products/eventline/test/dev-server.test.js  # server and queue tests with a stub build script; OUTPUTS unit test
CONTRIBUTING.md                             # one line, through docs-steward
.documentation/project.json                 # refreshed by docs-steward
```

**Structure Decision**: the plugin lives in `scripts/`, beside the build script it drives, so the config stays a few lines and the tests import the plugin directly with a stub `script`.
`vite.config.mjs` sits at the product root, where `vite` finds it without flags, and is outside the package's `files`.

## Complexity Tracking

None.
