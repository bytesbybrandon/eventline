# Test: eventline-axi-toon

- Slug: eventline-axi-toon
- Date: 2026-12-25
- Attempt: 1
- Result: verified

## Summary

The original reproduction now decodes every view: the reference decoder reads all 135 TOON views and every value it reads matches `-f json`.
The regression test failed before the fix for the reported reasons and passes after it, and every suite in the repository passes.

## Checks Performed

| Check | Command | Result | Note |
|---|---|---|---|
| Original reproduction | `node decode-all.mjs <worktree> every-shape.dsl folder` (script in `fix.md`) | pass | 135 decoded, 0 refused, 0 values differing from json; main: 97, 38, 24 |
| Regression test, before the fix | `node --test test/toon-output.test.js` on the unfixed code | fail, as expected | 3 of 4 failed, 315 faults; recorded in `fix.md` |
| Regression test, after the fix | `node --test test/toon-output.test.js` | pass | 4 of 4 |
| Every suite | `npm test` from the root | pass | eventline 999 of 999; the other workspaces 469, 35, 86, 101, 28, all passing |
| Site bundle current | `node scripts/build-site.js`, then `git status` | pass | no change after the rebuild |
| Bundle sizes | `node scripts/bench.js` | pass | `site/eventline.js` 52,645 bytes gzip (limit 62,500, main 52,022) |
| Measure | `npm run measure` in `products/eventline` | pass | exit 0, no allow-list notes |
| Bench | `node scripts/bench.js` on main and on this branch | pass | the measured paths do not call the changed code; differences are noise |

## Output Excerpts

```
$ node --test test/toon-output.test.js
# pass 4
# fail 0

$ node decode-all.mjs <worktree> every-shape.dsl folder
views: 135, decoded: 135, refused: 0, values differing from json: 0
```

## Residual Risks

- The committed test checks the TOON subset eventline-axi prints with its own small checker, not the reference decoder; the decoder run above is the cross-check, and it is not repeated in CI.
- Scripts or agents that matched the old text (`counts[7]:`, `""` quoting, `constraint:` lines, comma-joined `deps`) see the new shapes.

## Recommendation

Proceed to the pull request.
