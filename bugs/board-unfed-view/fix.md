# Fix: board-unfed-view

- Slug: board-unfed-view
- Date: 2026-12-16
- Attempt: 1
- Status: applied

## Summary

- `placeViews` looks up, once per board, the commands that read each read model with `from [...]`.
- A read model none of whose source events has a box, and that a command reads, goes into a new column inserted just left of its leftmost reader.
- Further unfed read models with the same first reader stack in that column, in source order (approved answer to open question 1).
- Every other read model keeps its placement: right of its latest boxed event, or at the end of the timeline when nothing reads it or only policies read it.
- No playground change: the owner ruled the fit width band out of scope.

## Changes

| File | Change | Note |
|---|---|---|
| `products/eventline/lib/diagram/board.js` | `placeViews` builds a readers map and calls the new `unfedColumn` when no source event has a box | header comment and budget block updated |
| `products/eventline/test/diagram.test.js` | two #205 tests; five repeat tests moved from rate-limiter's `TierLimit` to the new `READ_BEFORE_WRITTEN` probe, added to `PROBES`; probe expectations updated | approved at assessment review |
| `products/eventline/test/fixtures/guarantee/example-rate-limiter.json` | `TierLimit` drawn once at column 1, its repeat gone, `rep:1:evt:request-logged` renumbered to `rep:0`, 8 columns instead of 9 | regenerated with `UPDATE_GOLDENS=1` |
| `products/eventline/site/eventline.js` | rebuilt with `node scripts/build-site.js` | 60,322 bytes gzip, budget 62,000 |
| `products/eventline/EVENTLINE-AXI.md` | one sentence on where an unfed read model sits | |

## Tests Added or Updated

- `read models (#205): one no recorded event feeds sits just before its first reader, drawn once; the others keep their place`: the issue model, two readers, mixed recorded and unrecorded sources, a named policy's `from [...]`, a `from [A]` automation and an unread read model, under every rule set.
- `read models (#205): unfed read models with the same first reader stack in one column just before it`.
- Moved to the `READ_BEFORE_WRITTEN` probe (a command reads `V` before the command that records its event, through a loop): `decides svg`, `repeats: in the playground every copy acts as the element`, `repeats: a repeat node names its original...`, `repeats svg: ...`; `repeats: a source-side repeat gets its own new column...` uses the same loop with two read models.
- `repeats: rate-limiter ...` now asserts `TierLimit` is drawn once just left of `makeRequest`, with one repeat left (`request-logged`).
- `repeats: each probe ...`: `assumedTriggerProjectsLeft` now draws `V` once before `a`, and `w` invokes `a` directly; the assumed `ping` is still repeated left of `V`; the new probe's `V` is repeated left of `look`.

## Pre-fix Failure Evidence

Run on the unfixed code (`node --test --test-name-pattern="#205" test/diagram.test.js`), and again with the test file copied into a clean main export:

```
not ok 1 - read models (#205): one no recorded event feeds sits just before its first reader, drawn once; the others keep their place
    issue core: Config is drawn once
not ok 2 - read models (#205): unfed read models with the same first reader stack in one column just before it
  expected: 3
  actual: 2
```

## Local Verification

- `node --test test/diagram.test.js`: 86 pass, 0 fail.
- `npm test` from the root: 969 + 101 + 2 pass, 0 fail.
- `node scripts/bench.js`, alternating main and branch, three runs each: within noise (board ms at 10x, median 17.27 on main and 17.82 on the branch; at 50x, 160.59 and 165.88).

## Deviations from Assessment

- The policy and automation cases assert the read model sits right of `addItem` rather than in the next column, because under `workshop`, `eventmodeling` and `slicerm` an implied read model can take that column.
- The playground CSS change was dropped by the owner.

## Follow-ups

- None.
