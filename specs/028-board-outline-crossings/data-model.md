# Data Model: board within its P0 budget with many boundaries

No parsed-model entities change and no diagram output changes.

- **Bracket** (`gridOf` in `lib/diagram/geometry.js`): `{ id, group, c0, c1, s0, s1 }` gains `rect`, its index-space rectangle `{ x1, x2, y1, y2 }` from `rectOf`, computed once per board.
- **Obstacle set** (`placeLabels`): `{ rects, segs, rb, sb, add }`, where `rects` and `segs` are today's arrays, `rb` and `sb` map a 64 px band number to the indices of the rectangles and segments that reach it, and `add(rect)` appends a rectangle and indexes it.
- **Taken cells** (`grid()` in `lib/diagram/board.js`): `occupied` maps a lane to an array whose entry at a column is the number of rows used there (missing or 0 means free); it replaces the `"lane:col"` string keys.
- **Comparison record** (one-off, not committed): `input`, `kind`, `format`, `theme`, `profile`, `showUnused`, `links`, `sha256` (or the error message), and for the test recording `testFile`, `index`, `fn` (`renderBoard` or `renderGraph`), `sha256`.
- **Bench row**: `scale`, `bytes`, `parse ms`, `check ms`, `board ms`, `loop ms`, `deploy ms` (unchanged).
