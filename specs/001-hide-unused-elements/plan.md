# Implementation Plan: Hide unused elements by default

**Feature Directory**: `specs/001-hide-unused-elements` | **Date**: 2026-12-05 | **Spec**: `specs/001-hide-unused-elements/spec.md`

**Input**: Feature specification from `specs/001-hide-unused-elements/spec.md`

## Summary

Hide read models that nothing consumes, then prune the dead branch that only feeds them, so the event model board is readable by default.
Add a board control that reveals unused elements, remember the choice per browser, and keep the library, CLI output, validation and non-board diagrams unchanged by default.

## Technical Context

**Language/Version**: JavaScript, CommonJS, Node 22  
**Primary Dependencies**: `commander` (runtime), no new dependency  
**Storage**: Browser local storage for one boolean preference; model files remain plain `.dsl` text  
**Testing**: `node --test` (`test/diagram.test.js`, `test/site.test.js`, full `npm test`)  
**Target Platform**: Node CLI and static browser site (`site/`, `site/app/`)  
**Project Type**: Library + CLI + static web app  
**Performance Goals**: P0 edit loop under 50 ms at 30 kB DSL; board filter O(nodes + edges)  
**Constraints**: Library path stays pure; `site/eventline.js` bundle <= 60 kB gzip; no em dashes; docs one sentence per line  
**Scale/Scope**: Event model board in homepage playground and modeling app; no system diagrams, no CLI output changes

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status | Notes |
|-----------|------|--------|-------|
| I. Pure Library Core | Filter logic stays in pure `lib/` modules; browser storage stays in `site/`. | Pass | No fs/network in library. |
| II. The Model Is the Only Source of Truth | Library default rendering still draws the full model; UI applies an explicit view filter with a labeled control. | Pass with justification | FR-015 makes the filter view-only and keeps library default full. The UI default hides unused elements only through an explicit control. |
| III. One Implementation, Browser and CLI | Playground and app use the same bundled `lib/` board code. | Pass | One filter path. |
| IV. Performance Is Part of Correctness | Filter is linear; bench before/after; bundle budget checked. | Pass | P0 change requires `node scripts/bench.js`. |
| V. Rules and Docs Are Generated, Not Hand-Maintained | No rule catalogue change; docs updated only if behavior is documented. | Pass | No generated rule page change expected. |
| VI. Verified Changes, Public by Default | Tests, build-site and bench required. | Pass | No secrets or private content. |

Post-design re-check: pass. The design keeps library defaults full, stores preference only in browser code, and adds no dependency.

## Project Structure

### Documentation (this feature)

```text
specs/001-hide-unused-elements/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── board-filter.md
└── tasks.md
```

### Source Code (repository root)

```text
lib/
├── diagram/
│   ├── board.js        # unused calculation and graph pruning
│   └── index.js        # pass showUnused option through render
└── index.js            # public render API unchanged except options support

site/
├── playground.js       # checkbox, preference load/save, redraw
├── playground.css      # control styling
├── index.html          # playground control markup
├── app/
│   ├── index.html      # app control markup
│   └── app.js          # no behavior change expected
└── eventline.js        # rebuilt bundle

test/
├── diagram.test.js     # board filter cases
└── site.test.js        # markup/bundle assertions if needed

scripts/
└── build-site.js       # rebuild after lib/site changes
```

**Structure Decision**: Use the existing library + CLI + static site layout. Put the filter in `lib/diagram/board.js`, thread options through `lib/diagram/index.js`, and keep browser preference and control code in `site/playground.js` and the two HTML pages.

## Design

### Phase 0: Research

- Confirm the board is the only affected surface and the library default must remain full.
- Confirm the cascade rules from the spec: read model unused, then event, then command, then actor.
- Confirm zero-consumer emitted events remain visible.

See `specs/001-hide-unused-elements/research.md`.

### Phase 1: Data model and contract

- Define board element usage state and the browser preference.
- Define the `showUnused` option contract for `buildBoard` and `render`.

See `specs/001-hide-unused-elements/data-model.md` and `specs/001-hide-unused-elements/contracts/board-filter.md`.

### Implementation outline

1. Add board tests first for unused read models, cascade pruning, zero-consumer emitted events, implied read models, and toggle equivalence.
2. Implement `buildBoard(model, options)` with default `{ showUnused: true }`.
3. Compute used read models from model references: command `from`, policy `from`, policy trigger `from`, and read-model `@trigger`.
4. Build the full graph, then prune when `showUnused` is false in this order:
   - drop unused read model nodes;
   - drop events whose only consumers are removed read models/policies and that are not zero-consumer emitted gaps;
   - drop commands whose every emitted event node is removed;
   - drop actors whose every command node is removed;
   - drop edges that reference removed nodes and slices/groups that become empty.
5. Keep node identity and ordering stable for remaining nodes.
6. Thread `showUnused` through `lib/diagram/index.js` and SVG/graph exporters as needed.
7. Add a labeled checkbox near board tools in `site/index.html` and `site/app/index.html`.
8. In `site/playground.js`, load/save the preference, include it in draw options, redraw on change, and clear selection when the selected node is filtered out.
9. Rebuild `site/eventline.js` and the site artifacts.
10. Run tests and bench.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Default UI hides stated but unused elements (tension with Principle II) | The feature's value is less clutter on first view for issue #74. | Showing everything by default keeps the clutter and makes the feature opt-in in the wrong direction; the library default remains full and the UI control makes the filter explicit. |
