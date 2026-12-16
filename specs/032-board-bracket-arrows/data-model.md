# Data Model: stop the route search of board arrows that cannot keep the bracket rule

No parsed-model entities change and no diagram output changes.

- **Bracket** (`gridOf` in `lib/diagram/geometry.js`, unchanged): `{ id, group, c0, c1, s0, s1, rect }`, where `c0..c1` are columns and `s0..s1` are flat slot indices across all lanes.
- **Arrow ends** (`grid.at`, unchanged): `{ c, s }`, a column and a flat slot index.
- **Floor** (new, `excessFloor(grid, a, b)`): 0 or 2; 2 exactly when a walling pair exists (spec, Key Entities), with `w.c0 > min(a.c, b.c)` and `w.c1 < max(a.c, b.c)`.
  Validation: a lower bound on the excess of every route from `a` to `b` (research R1); never above the excess of today's chosen route.
- **Route search state** (`routeEdges`, per arrow): `best` (the first try with the least excess, as today) and `floor` (-1 until the first try that breaks the rule, then the floor).
  Transitions: a try with excess 0 returns it; otherwise the floor is computed once, and the search returns `best` as soon as `best.excess <= floor`; when every try is spent it returns `best`, as today.
- **Comparison record** (one-off, not committed): as in #127 (specs/028-board-outline-crossings, data model), with the 2x and 3x bench models added.
- **Bench row**: `scale`, `bytes`, `parse ms`, `check ms`, `board ms`, `loop ms`, `deploy ms` (unchanged), plus the scratch hidden-row `board ms` and the scratch route-try count.
