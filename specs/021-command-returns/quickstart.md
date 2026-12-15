# Quickstart: command responses

Save the dating model as `swipe.eventline`:

```text
// fragment: dating swipe
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)
event pair-matched { swiperId, targetId }

user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right)
  @trigger(type=endpoint, name="SwipeApi", route="POST /swipes")
  @accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]
```

1. `npx eventline-axi parse swipe.eventline -f json` shows `commands[0].returns` with the `Match` shape and `swiped-right`, and no `returns` in `annotations`.
2. `npx eventline-axi validate swipe.eventline` lists only the accepted `guard-outside-append` finding.
3. `npx eventline-axi triggers swipe.eventline` shows a last column `returns` reading `Match | swiped-right` on the `SwipeApi` row; `commands` shows the same column.
4. `npx eventline-axi diagram eventmodel swipe.eventline -o board.svg` draws the swipe command with the note `returns Match | swiped-right`.
5. Change `@returns(...)` to `@returns(match-created)` and validate: one `unknown-return` error on the command's line.
6. Change it to `@returns(Match { matchId } from pair-matched)` and validate: one `unsourced-return-field` warning naming `matchId` and the match branch's guard.
7. Change it to `@returns(pair-matched, swiped-right)` and parse: a parse error on the command's line asking for `|` between alternatives.
8. In code: `const { parse, responseOf } = require('eventline-axi')`; for each branch of the swipe command, `responseOf(cmd, branch)` gives `{ reject: 'DAILY_LIMIT' }`, the `Match` alternative, and `swiped-right`.
9. Remove `@returns` and run every command again: the output matches the output before this change.
