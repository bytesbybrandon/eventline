# Data Model: board crossings

The board (`buildBoard`) is unchanged: nodes with `lane`, `col`, `row`; edges with `from`, `to`, `kind`, `label`; slices; groups.

## Grid (index space, `gridOf`)

- `slots`: `[{ lane, row }]` top to bottom; slot index of each node.
- `channels`: `slots.length + 1`; channel k lies above slot k.
- `gaps`: `cols + 1`; gap c lies left of column c.
- `brackets`: `[{ id, cols: [c0, c1], slots: [s0, s1], pad }]` from `board.groups`, with `pad` as today (9 + 5·i).

## Route (`routeEdges`)

`{ edge, shape, runs, labelRun }`:
- `shape`: `channel`, `adjacent` (next column, no channel run), `straight`, `down` (same column), `return`, `tree`.
- `runs`: ordered `[{ dir: 'h' | 'v', in: 'gap' | 'channel' | 'side', index, from, to }]`, `from` and `to` in index space.
- `labelRun`: the run that carries the label, or `{ beside: <vertical run> }` for `down` and `return`, or none.

## Tracks (`assignTracks`)

- per gap and per channel: ordered `[{ route, run, offset }]`, `offset` in px from the edge (12, then +8, +18 above a labelled channel track);
- per box side: `[{ route, offset }]` entry and exit points;
- `gapWidth[c]` and `channelHeight[k]` needed (FR-004).

## Geometry (`boardGeometry`, returned)

```text
{
  width, height,
  boxes:    Map(id -> { x, y, w, h }),                 // outline, not a command's shadow
  notes:    [{ of, text, x, y, w, h, baseline }],      // one per note line
  brackets: [{ id, x, y, w, h, label: { text, x, y, w, h, baseline } }],
  edges:    [{ edge, d, points: [[x, y]], label: { text, x, y, w, h, baseline } | null }],
  lanes:    [{ lane, y, h }]                           // bands and row labels
}
```

Text boxes follow FR-002 (0.6 em sans, 7.3 px at 12 px monospace, 1.5 px halo).
`renderBoard` writes SVG from this alone; the crossing test reads this alone.
