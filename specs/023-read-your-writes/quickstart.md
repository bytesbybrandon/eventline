# Quickstart: read-your-own-writes with positions

Save the dating model with `Matches` from the spec's User Story 1 as `swipe.eventline`.

1. `npx eventline-axi parse swipe.eventline -f json` shows `commands[0].position: true` and `views[0].awaits: ["swipeRight"]`, and neither in `annotations`.
2. `npx eventline-axi validate swipe.eventline` lists only the accepted `guard-outside-append` finding.
3. `npx eventline-axi commands swipe.eventline` shows `returns` reading `Match | swiped-right + position`; `triggers` shows the same on `SwipeApi` and a last column `awaits` reading `swipeRight` on `MatchesApi`.
4. `npx eventline-axi diagram eventmodel swipe.eventline -o board.svg` draws the note `returns Match | swiped-right + position` on the command and `awaits swipeRight` on `Matches`.
5. Remove `@position` and validate: one `unknown-await` error on the read model's line saying `swipeRight` returns no position.
6. Change `@awaits(swipeRight)` to `@awaits(likeProfile)` and validate: one `unknown-await` error saying no command is named `likeProfile`.
7. Change the read model's sources to `[profile-viewed*(swiperId)]` and validate: one `unrelated-await` warning.
8. Change it to `@awaits("swipeRight")` and parse: a parse error on the read model's line.
9. In code: `responseOf(cmd, branch)` gives `{ reject: 'DAILY_LIMIT' }`, the `Match` alternative with `position: true`, and `swiped-right` with `position: true`.
10. Remove `@position` and `@awaits` and run every command again: the output matches the output before this change, except `rules`.
