# Quickstart: tag queries

1. Write a model:
   `event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)` and
   `user -> swipeRight(swiperId, targetId) on [swiped-right*(#pair: sorted(swiperId, targetId)), swiped-right*(#swiper: swiperId, window: 1d) as today] --[count(today) >= 100]--> reject DAILY_LIMIT --[default]--> [swiped-right { swiperId, targetId }]`.
2. Run `node bin/eventline-axi parse <file> -f json`.
   Expected: `commands[0].on[0].tags` is `[{ name: "pair", expr: "sorted(swiperId, targetId)", fields: ["swiperId", "targetId"] }]`, and `on[1].args` is `window: 1d`.
3. Run `node bin/eventline-axi validate <file>`.
   Expected: no tag query finding and no `boundaries` finding.
4. Change `#pair` to `#match` and validate again.
   Expected: one `unknown-tag-query` warning on the command's line naming `pair, swiper` as declared.
5. Change the pair value to `sorted(swiperId, otherId)` and validate again.
   Expected: one `unsourced-tag-query` warning naming `otherId`.
6. Run `node bin/eventline-axi diagram eventmodel <file> -f mermaid`.
   Expected: the decides-from edge label reads `*, #35;pair; *, #35;swiper, window 1d, as today`.
7. Try `#pair` with no value, `# pair: x`, `#window: x`, `#pair: concat(a, b)`, `#p: a, #p: b`, and `from [V(#p: x)]`.
   Expected: a parse error on the statement's line for each.
8. Run `node bin/eventline-axi validate examples/billing.dsl` before and after the change.
   Expected: identical output except a reworded `command-boundary` or `boundaries` message.
9. Run `npm test`, `node scripts/build-rules-doc.js`, `node scripts/build-site.js` and `node scripts/bench.js` (before and after).
