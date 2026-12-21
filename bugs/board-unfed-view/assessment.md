# Assessment: board-unfed-view

- Slug: board-unfed-view
- Date: 2026-12-16
- Source: GitHub issue #205, https://github.com/bytesbybrandon/eventline/issues/205 (host github.com, allowlisted; read with `gh issue view 205`)
- Verdict: valid, reproduced
- Severity: medium (the board draws a read model twice and its title band misleads; no data or check is wrong)

## Report

> A read model fed only by events nothing records is drawn twice on the event model board: once at the end of the timeline, and once as a repeat just before the command that reads it.
>
> `eventline-axi diagram eventmodel` draws `view:Config` after `readItem` and `rep:0:view:Config` before it.
> When a command records `rate-set`, only one `Config` box is drawn.
>
> `placeViews` in `lib/diagram/board.js` puts a read model right of the latest event that feeds it.
> When none of its source events has a box, it falls back to the end of the timeline, so its reader is left of it and `placeRepeats` adds a repeat.
>
> Expected: a read model whose source events have no box sits just before its first reader, so it is drawn once.
> A read model nothing reads keeps today's placement.
>
> Also check: in the playground, a board for a model like this shows a large empty band above the diagram title.
> Find out whether the diagram's own size or the playground's fit causes it, and fix it if it comes from the diagram.

## Symptom

A read model whose source events no command records is placed at the end of the timeline, right of the command that reads it, so the board draws it a second time as a repeat left of that command (three times when two commands read it).
Expected: one box, just before the first command that reads it.

## Reproduction

Models are in the lane scratch folder `b205/`; `dump.js` prints each box's column and lane from `buildBoard`.

| Model | Board on main (command row) | Boxes for the read model |
|---|---|---|
| issue repro (`Config`, `Items`) | `1 Items, 2 rep:0:view:Config, 3 readItem, 4 Config` | 2 |
| two commands read an unfed `Config` | `1 rep:0:Config, 2 readItem, 3 rep:1:Config, 4 closeItem, 5 Config` | 3 |
| owner model `mnemo.dsl` (`Config`) | `5 rep:1:view:Config, 6 recallMemory, 7 Config` | 2 |
| `examples/rate-limiter.dsl` (`TierLimit`, fed by tier events nothing records) | `1 rep:0:view:TierLimit, 2 makeRequest, 5 TierLimit` | 2 |
| `Config` fed by one recorded and one unrecorded event | `1 Config, 2 readItem` | 1 (correct) |
| unfed `Config` read only by a named policy's `from [...]` | `1 Config, 2 policy:Notify` | 1 (correct) |
| unfed `Config` read only by `from [Config] -> notifier -> ...` | `1 Config, 2 pol:notifier` | 1 (correct) |
| unfed `Config` nothing reads | `1 Config` (end) | 1 (correct) |

The CLI shows the same: `eventline-axi diagram eventmodel repro.dsl` draws `view:Config` after `readItem` and `rep:0:view:Config` before it.

The empty band: the playground (`site/app/`, 1440x900 viewport) with `mnemo.dsl` loaded.

| Mode | Board pane | SVG drawn | Gap from pane top to SVG top | Gap to title |
|---|---|---|---|---|
| fit height (default) | 830x698 | 3603x674 | 12 px | 30 px |
| fit width | 830x698 | 830x155 | 271 px | 276 px |

The SVG itself starts its title at y=30 in a 3004x562 viewBox, so the diagram has no band; the band appears only in fit width.
Screenshots: `b205/before-fit-width.png`, `b205/before-fit-height.png`.

## Suspected Code Paths

- `products/eventline/lib/diagram/board.js:422` `placeViews`: `col = srcCols.length ? g.next('command', Math.max(...srcCols)) : g.free('command', g.end)`; the fallback ignores the read model's readers.
- `products/eventline/lib/diagram/board.js:445` `placeReads`: adds the `reads` arrow from the read model to each command; when the read model is right of the command the arrow runs backward.
- `products/eventline/lib/diagram/board.js:728` `placeRepeats`: rewires each backward arrow to a repeat, which is the second box.
- `products/eventline/site/playground.css:130` `.pg__board.is-fit { place-items: center; }`: in fit width the SVG is as wide as the pane and much shorter, so the grid centres it vertically and leaves equal bands above and below.

## Root Cause Hypothesis

Confidence: high.
`placeViews` places a read model only relative to the boxes of its source events.
When none has a box it falls back to the first free column at the end of the timeline, which is right of every command placed so far, including the ones that read it, so `placeRepeats` must repeat it left of each reader.
The band is the playground's fit width centring a short, wide SVG vertically, not the diagram's own size.

## Proposed Remediation

Placement rule for `placeViews`, applied only when none of the read model's source events has a box when read models are placed:

1. If one or more commands read it with `from [...]`, insert a new column just left of the leftmost of those commands and place it there, so it is drawn once and every reader is to its right.
2. Otherwise (nothing reads it, or only policies read it) keep today's end-of-timeline placement; a policy's processor already sits right of what it reads, so no repeat arises.

A read model with at least one boxed source event keeps today's placement, right of the latest one, even when that puts it right of a reader.
Several unfed read models with the same first reader: see Open Questions.

The change is a lookup of readers built once per board (O(c·f)) and one extra branch in `placeViews`; complexity stays O(v·s + c·f) plus the existing inserts.

Playground band: change `.pg__board.is-fit` from `place-items: center` to `place-items: start center`, so fit width pins the SVG to the top of the pane; one CSS line in `site/playground.css`.

Files likely to change:

- `products/eventline/lib/diagram/board.js` (placeViews, its header comment and budget block)
- `products/eventline/site/eventline.js` (rebuilt bundle)
- `products/eventline/site/playground.css` (the fit width alignment, if approved)
- `products/eventline/test/fixtures/guarantee/example-rate-limiter.json` golden (TierLimit is now drawn once, before makeRequest; the remaining repeat renumbers from `rep:1` to `rep:0`)
- `products/eventline/test/diagram.test.js` (see below)
- `products/eventline/EVENTLINE-AXI.md` (one sentence on read model placement)

Regression tests:

- A new test over the issue repro, the two-reader model, the mixed fed and unfed model, the policy-only and `from [A]` automation models, and the unread model: one box per read model, placed just left of the first reader when unfed and read by a command, placed as today otherwise.
- A playground test that fit width aligns the board to the top.
- Five existing repeat tests use rate-limiter's `TierLimit` repeat as their example of a read model repeat, which is the bug itself.
  They move to a new probe where a read model is legitimately repeated (a command reads it before the command that records its event), added to `PROBES` so the no-backward-arrow guarantee covers it.
  The `assumedTriggerProjectsLeft` and "source-side repeat column" probes change expectation: `V` (and `W`) are now drawn once before their reader; the assumed `ping` event is still repeated left of `V`.

## Risks

- `placeViews` is P0: bench before and after, alternating main and branch, three runs each.
- Inserting a column shifts later columns, which can move arrows on other boards; only rate-limiter's golden moves in the prototype, and the full suite otherwise passes.
- An unfed read model's source event can still get a box later when it starts a policy; that event is then repeated left of the read model, which is correct (the event is drawn where it starts the policy), but it is a repeat of the event instead of the read model.
- The bundle grows by about 40 bytes gzip (prototype: 60,196 to 60,234), under the 62,000 budget.

## Open Questions

1. Two or more unfed read models with the same first reader, such as `from [V, W]`: [NEEDS CLARIFICATION: one column each, or stacked in one column?]
   Options: (a) stacked in one shared column just left of the reader, as repeats feeding one target are today (recommended: compact, keeps the existing "source-side repeat column" test's intent); (b) one new column each, in source order (simplest code).
2. Fix the playground fit width band in this PR: [NEEDS CLARIFICATION: include the one-line CSS change?]
   Options: (a) yes, top-align fit width in this PR (recommended: one line, in this repo, the issue asks for it); (b) report only and leave for a follow-up.
