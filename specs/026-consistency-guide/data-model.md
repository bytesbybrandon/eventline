# Data Model: consistency guide

No new model types; the change adds content and a build step.

## Board marker

- Text: `<!-- board: NAME -->` on its own line, right after a fenced model block.
- `NAME` is an example file name without `.dsl`; it must exist in `examples/`.
- Replaced at docs-site build by `<img class="only-light" src="/eventline/docs/diagrams/NAME-eventmodel-light.svg" alt="The event model board for NAME" />` and the `only-dark` twin.
- A marker naming a missing file fails the sync with a message naming the page and the name.

## Generated files (not committed)

- `docs-site/public/diagrams/NAME-eventmodel-light.svg` and `-dark.svg` for each marked example: `swipe-right`, `swipe-right-pair-stream`, `username`.

## Example files

| File | Holds |
|---|---|
| `examples/swipe-right.dsl` | `swiped-right` with `@tags(pair: sorted(swiperId, targetId), swiper: swiperId)`, `pair-matched`, `swipeRight` with `@append(#pair) @conflict(retry=3)`, `@returns(Match ... \| swiped-right) @position`, `@accept(guard-outside-append, ...)`, `DAILY_LIMIT`; `Matches` `@update(async) @awaits(swipeRight)` |
| `examples/swipe-right-pair-stream.dsl` | `boundary Pair(pairId)`, events carry `pairId`, `swipeRight ... in Pair(pairId) @conflict(retry=3)`, reads `swiped-right*(pairId)`, no daily limit |
| `examples/username.dsl` | `boundary Username(username)`, `claimUsername ... in Username(username)`, reads `username-claimed*(username)`, `reject TAKEN` |
