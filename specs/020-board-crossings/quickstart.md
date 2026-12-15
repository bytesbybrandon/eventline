# Quickstart: board crossings

1. On main, run `node specs/020-board-crossings/probe.js` and keep the tables; run `node scripts/bench.js` and keep its table.
2. Write the issue's model to a file and run `node bin/eventline-axi diagram eventmodel issue.dsl --profile workshop > board.svg`; open it.
   Expected after the change: the arrow from `tweet-liked` to its implied read model climbs in a gap and never touches `shipOrder()`; the `[default]` arrow reaches `recordLike()` along a channel above `sendLikeNotification()`; `userId != ownerId` sits above a horizontal run, clear of every line.
3. Run `node bin/eventline-axi diagram eventmodel examples/twitter-pure.dsl > board.svg` and open it.
   Expected: no arrow through a box, a note or a bracket label; the notes under commands with their own events start right of the tree line.
4. Run `-f mermaid` and `-f dot` on each example.
   Expected: output identical to main.
5. Run `node --test test/board-crossings.test.js`.
   Expected: passes; on main (before the change) it fails, naming arrows and labels.
6. Break it on purpose: make `toPixels` draw one arrow straight from its source to its target, and rerun the test.
   Expected: it fails naming the model, rule set, arrow and box.
7. Run `npm test`, `node --test test/guarantee.test.js` (no golden change), `node scripts/build-site.js`, and `node scripts/bench.js`; put both bench tables and each example's board size before and after in the PR.
