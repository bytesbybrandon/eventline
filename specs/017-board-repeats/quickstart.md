# Quickstart: board repeats

1. Run `node bin/eventline-axi diagram eventmodel examples/rate-limiter.dsl > board.svg` and open it.
   Expected: a `TierLimit` box marked `↻` and `repeat` sits just left of `makeRequest` with the dashed read arrow running forward into it; a `request-logged` box marked `↻` sits just right of the unnamed automation; the `request-logged` return arrow under `makeRequest` is unchanged; the legend shows "↻ = repeat of an element drawn elsewhere"; the `<desc>` counts are as before.
2. Run the same with `--profile workshop`.
   Expected: the same two repeats.
3. Run with `-f mermaid` and `-f dot`.
   Expected: output identical to main.
4. Run `node bin/eventline-axi diagram eventmodel examples/billing.dsl`.
   Expected: no repeat and no `↻` legend entry.
5. In the playground, load the rate-limiter example and point at either `TierLimit` box.
   Expected: both light, the readout reads "TierLimit is a read model (repeat)." on the repeat, and clicking it selects the `readmodel TierLimit` lines.
6. Run `node scripts/bench.js` before and after, `npm test`, `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, `node scripts/build-site.js`, and the `docs-steward` skill in maintain mode.
