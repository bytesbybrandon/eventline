# Quickstart: list-read-guard

1. Validate the issue's model: `Matches(swiperId)` with `@query(returns=list)`, read as `from [Matches(swiperId) as m]`, guarded by `m.targetId != targetId`.
   Expected: one `list-read-guard` warning naming the command, `Matches`, `list` and the guard, after the `lagging-guard` warning for the same read.
2. Change the guard to `count(m) == 0`, or the read model to `returns=one` or no `@query`.
   Expected: no `list-read-guard`.
3. Validate every file in `examples/` and the docs code blocks.
   Expected: no `list-read-guard`.
4. Run `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `npm test` and `node scripts/bench.js`, and measure the gzip size of `site/eventline.js`.
