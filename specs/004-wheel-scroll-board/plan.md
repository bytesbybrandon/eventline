# Implementation Plan: Wheel scroll on focused board

**Branch**: `004-wheel-scroll-board` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

## Summary

Add overflow-aware wheel scrolling to the focused board in `site/playground.js`. Keep Ctrl/Cmd+wheel zoom, ignore unfocused wheel, normalize deltaMode, lock axis per gesture burst.

## Technical Context

**Language/Version**: Browser JS in shared playground  
**Primary Dependencies**: none  
**Storage**: N/A  
**Testing**: `node --test` site tests + manual smoke  
**Target Platform**: browser playground/app  
**Project Type**: static site  
**Performance Goals**: handler O(1) per wheel event  
**Constraints**: no page-scroll swallow when unfocused; preserve zoom/arrows/drag/touch  
**Scale/Scope**: `site/playground.js`, maybe small test

## Constitution Check

- I Pure Library Core: PASS (site only)
- II Model Is Source of Truth: PASS (view interaction only)
- III One Implementation: PASS (shared playground)
- IV Performance: PASS
- V Rules/Docs Generated: PASS
- VI Verified Changes: PASS

Post-design re-check: PASS.

## Project Structure

```text
specs/004-wheel-scroll-board/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/board-zoom.md
└── tasks.md

site/playground.js
test/site.test.js
```

## Complexity Tracking

No violations.
