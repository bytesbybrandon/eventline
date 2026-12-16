# Implementation Plan: Link the app from the landing page and give each thing one name

**Branch**: `feat/app-link-132` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

The landing page's top bar button changes from "Write one" (to `#play`) to "Open the app" (to `app/`), the top bar nav and footer call the embedded section "Write one", and the footer gains an "App" link.
The docs header, docs home button and docs code-block links say "App", "Open the app" and "Open in the app".
README, `docs/ARCHITECTURE.md`, `PERFORMANCE-STANDARDS.md` and `CONTRIBUTING.md` get the exact wording FR-003 lists.
Two existing tests gain assertions on the new labels and targets.
The docs site's astro moves from 7.4.1 to the latest 7.x through `npm install` inside `docs-site/` only.
Only markup, prose, one CSS rule and the docs lock file change; no script, no `lib/` file and no `site/eventline.js` byte.

## Technical Context

**Language/Version**: static HTML and CSS; Astro components; JavaScript (ES modules) for the Expressive Code plugin; Node 22 for tests.
**Primary Dependencies**: none new; astro 7.4.1 to 7.5.2 (latest 7.x) in `docs-site/`; `@astrojs/starlight` stays `^0.42.10` (its peer range is `astro ^7.2.10`).
**Storage**: none.
**Testing**: `npm test` (`test/playground.test.js`, `test/docs-site.test.js`); `node scripts/a11y.js disclosure/pages` staged as CI does; a headless Playwright fit check for the top bar.
**Target Platform**: GitHub Pages: `/eventline/`, `/eventline/app/`, `/eventline/docs/`.
**Project Type**: library plus CLI plus static site plus Astro docs site.
**Performance Goals**: none affected; no code on the P0 edit loop changes.
**Constraints**: `lib/` and `site/eventline.js` unchanged; `id="play"` and every `#play` address unchanged; docs one sentence per line, no em dashes; npm runs only inside `docs-site/`.
**Scale/Scope**: about ten text edits in nine files, one CSS rule, two test files, two docs lock files.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | no file under `lib/` changes | pass |
| II. The Model Is the Only Source of Truth | no diagram or model output changes | pass |
| III. One Implementation, Browser and CLI | `site/eventline.js` is byte-identical; the app and section keep sharing `site/playground.js` | pass |
| IV. Performance Is Part of Correctness | no P0 or P1 function changes, so no bench run | pass |
| V. Rules and Docs Are Generated | no rule or generated doc changes; `node scripts/build-site.js` leaves no diff | pass |
| VI. Verified Changes, Public by Default | tests extended, a11y check staged as CI, disclosure check untouched | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/031-app-link/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

No `contracts/`: the only interface is the set of links and labels, listed in data-model.md.

### Source Code (repository root)

```text
site/index.html                              # top bar CTA, nav label, copy-status hint, footer links
site/site.css                                # one rule: short "app" label below 361 px (research R1)
docs-site/src/components/Header.astro        # "Playground" -> "App"
docs-site/src/components/Hub.astro           # "Open the modeling app" -> "Open the app"
docs-site/src/code/open-in-playground.mjs    # link text, plugin name and comments -> "Open in the app"
docs-site/package.json, package-lock.json    # astro ^7.4.7 or later within 7 (research R3)
README.md, docs/ARCHITECTURE.md, PERFORMANCE-STANDARDS.md, CONTRIBUTING.md  # FR-003 wording
test/playground.test.js                      # top bar, footer, id="play" assertions
test/docs-site.test.js                       # header label and code-block link text assertions
```

**Structure Decision**: edit the existing markup and prose in place; no new file, script or component.

## Complexity Tracking

None.
