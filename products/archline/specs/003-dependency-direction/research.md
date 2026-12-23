# Research: Fix the engine dependency direction

**Decision**: A small import scanner in the test (regex over `import ... from '...'` and `export ... from '...'`) rather than a dependency-graph tool.
**Rationale**: The codebase uses only static ES imports; no new dependency.
**Alternatives considered**: madge or dependency-cruiser, rejected as new dependencies for one check.

**Decision**: Layer cycles are computed on the folder graph after mapping `src/domain/arch/` into `domain`.
**Rationale**: The spec's Layer rules and US1 scenario 2.
