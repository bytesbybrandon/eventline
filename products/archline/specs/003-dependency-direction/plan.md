# Implementation Plan: Fix the engine dependency direction

**Branch**: `refactor/dependency-direction-4` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

Write the dependency check first and show it failing on today's layout, then move files with `git mv` and update import paths, with no code changes beyond imports and the two extracted modules.

1. `test/dependencies.test.js`: scans every `.js`/`.mjs` file in `src/`, `bin/` and `site/` (excluding `site/vendor/`), resolves relative imports, assigns each file a layer by folder per the spec's Layer rules, reports forbidden imports (file, imported path, rule), file cycles and layer cycles (each with every step in order), and fails on files in unlisted folders.
2. Commit it failing on the current layout (SC-001).
3. `src/domain/style.js`: move `MODES`, `PERSISTENCES`, `TOPOLOGIES`, `SHARES`, `MAX_INSTANCES`, `persistenceForMode` out of `graph.js`; `graph.js` re-imports them (and re-exports them for its current importers inside the domain).
4. `src/domain/keys.js`: move `elementKey` out of `adapters/eventline.js`; the adapter imports it from the domain.
5. `git mv src/arch src/domain/arch`; update imports to `../style.js`, `../keys.js`, `../../kernel/`.
6. Update `src/index.js`, the codec and the tests' import paths; exports compared by name before and after.
7. Docs: guardrail boundaries and Known violations removed; architecture README layout.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later. **Dependencies**: none new. **Testing**: `node --test`; `test/golden/behavior.json` must stay byte for byte unchanged.

## Constitution Check

| Principle | Result |
|---|---|
| I to II, IV to VI | unchanged (no behavior change) |
| III | fixed by this feature, enforced by the new test |

## Project Structure

```text
src/domain/style.js, src/domain/keys.js, src/domain/arch/ (moved), src/domain/graph.js, src/adapters/eventline.js, src/adapters/document-codec.js, src/index.js
test/dependencies.test.js (new); test/*.test.js import paths
docs/guardrails/ARCHITECTURE.md, docs/architecture/README.md
```

## Complexity Tracking

None.
