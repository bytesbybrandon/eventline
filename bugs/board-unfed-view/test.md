# Test: board-unfed-view

- Slug: board-unfed-view
- Date: 2026-12-16
- Attempt: 1
- Result: verified

## Summary

The issue's reproduction now draws `Config` once, and the owner's model draws its `Config` once, just before `recallMemory`.
The regression tests failed before the fix and pass after it, and the whole suite passes.

## Checks Performed

| Check | Command | Result | Note |
|---|---|---|---|
| Original reproduction, main | `eventline-axi diagram eventmodel repro.dsl` (main export) | 2 boxes | `view:Config` and `rep:0:view:Config` |
| Original reproduction, branch | same, on the branch | 1 box | `view:Config` only |
| Owner model | `buildBoard` on `mnemo.dsl` | 1 box | `Config` at column 5, `recallMemory` at 6; no backward arrow |
| Regression tests, pre-fix | `node --test --test-name-pattern="#205" test/diagram.test.js` on unfixed code | fail | recorded in `fix.md` |
| Regression tests, post-fix | same, on the branch | pass | 2 of 2 |
| Diagram suite | `node --test test/diagram.test.js` | pass | 86 of 86 |
| Full suite | `npm test` from the root | pass | 969, 101 and 2, 0 fail |
| Site build | `node scripts/build-site.js` | pass | `site/eventline.js` 60,322 bytes gzip, budget 62,000 |
| Bench | `node scripts/bench.js`, alternating main and branch, three runs each | within noise | board ms median at 10x 17.27 main, 17.82 branch |

## Output Excerpts

```
data-id="view:Config" data-id="rep:0:view:Config" <- main
data-id="view:Config" <- branch
```

```
# pass 969
# fail 0
```

## Residual Risks

- An unfed read model whose event later gets a box because it starts a policy now has that event repeated left of it, instead of the read model repeated; covered by the `assumedTriggerProjectsLeft` probe.

## Recommendation

Ready for a pull request.
