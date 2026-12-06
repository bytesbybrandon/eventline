# Implementation Plan: Start diagrams at 100% zoom

**Branch**: `002-start-at-100-zoom` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/002-start-at-100-zoom/spec.md`

## Summary

Change the shared playground board initial zoom state from fit to manual 100% so newly mounted boards render at natural size. Keep Fit button/`0` shortcut behavior and existing zoom controls unchanged. Update initial HTML state and add site tests.

## Technical Context

**Language/Version**: JavaScript (CommonJS library, browser IIFE playground), Node 22  
**Primary Dependencies**: commander (CLI only), esbuild (site bundle), node:test  
**Storage**: N/A (in-memory UI state only)  
**Testing**: `node --test` (`npm test`), targeted site/diagram tests  
**Target Platform**: Browser (site/app playground) + Node CLI unchanged
**Project Type**: Library + static site + CLI  
**Performance Goals**: No render-path regression; board render remains well under 50ms/30kB budget  
**Constraints**: Library pure; shared playground/app implementation; no new dependencies; keep fit/manual controls working  
**Scale/Scope**: UI state default in `site/playground.js` and initial markup in `site/index.html`, `site/app/index.html`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Pure Library Core**: PASS. No `lib/` changes planned.
- **II. Model Is Source of Truth**: PASS. Zoom is view state only; no model/render semantics change.
- **III. One Implementation**: PASS. Change shared `site/playground.js` used by site and app; rebuild `site/eventline.js`.
- **IV. Performance**: PASS. Only initial state constant/markup; no algorithmic change.
- **V. Rules/Docs Generated**: PASS. No rule changes.
- **VI. Verified Changes**: PASS. Will run targeted tests and full `npm test`; rebuild site.

Post-design re-check: PASS (no constitution violations).

## Project Structure

### Documentation (this feature)

```text
specs/002-start-at-100-zoom/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── board-zoom.md
└── tasks.md
```

### Source Code (repository root)

```text
site/
├── playground.js      # shared board zoom state/controls
├── index.html         # playground initial board/zoom markup
├── app/index.html     # app initial board/zoom markup
└── eventline.js       # rebuilt bundle

test/
└── site.test.js       # regression tests for initial zoom state
```

**Structure Decision**: Single-project web/library repo; modify shared playground UI and static markup only.

## Complexity Tracking

No constitution violations.
