# Implementation Plan: Fit-height mode beside fit-width

**Branch**: `003-fit-height-mode` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/003-fit-height-mode/spec.md`

## Summary

Add `fit-height` zoom mode alongside existing fit-width. Rename controls to Fit width / Fit height, make modes mutually exclusive (manual/fit-width/fit-height), update badge to `Fit width NN%` / `Fit height NN%`, keep `0` for fit width and add `9` for fit height. Recompute badge/scale on board resize.

## Technical Context

**Language/Version**: Browser JS (playground), CommonJS lib untouched  
**Primary Dependencies**: none new  
**Storage**: N/A  
**Testing**: `node --test` (site tests)  
**Target Platform**: Browser playground/app (shared `site/playground.js`)
**Project Type**: static site + library  
**Performance Goals**: no render-path regression; resize handler cheap  
**Constraints**: preserve #73 default manual 100%; no lib changes; shared playground/app markup  
**Scale/Scope**: `site/playground.js`, `site/playground.css`, `site/index.html`, `site/app/index.html`, `test/site.test.js`

## Constitution Check

- **I. Pure Library Core**: PASS. No lib changes.
- **II. Model Is Source of Truth**: PASS. View-only zoom state.
- **III. One Implementation**: PASS. Shared playground/app.
- **IV. Performance**: PASS. CSS/size calc only; ResizeObserver gated to fit modes.
- **V. Rules/Docs Generated**: PASS. No rule changes.
- **VI. Verified Changes**: PASS. Targeted + full tests; rebuild site.

Post-design re-check: PASS.

## Project Structure

### Documentation (this feature)

```text
specs/003-fit-height-mode/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── board-zoom.md
└── tasks.md
```

### Source Code

```text
site/playground.js
site/playground.css
site/index.html
site/app/index.html
test/site.test.js
```

**Structure Decision**: Shared playground UI only.

## Complexity Tracking

No violations.
