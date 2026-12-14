# Quickstart: event tags

1. Write a model:
   `event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)` and a command `user -> swipeRight(swiperId, targetId) --[default]--> [swiped-right { swiperId, targetId }]`.
2. Run `node bin/eventline-axi parse <file> -f json`.
   Expected: `events[].declared.tags` for `swiped-right` holds `pair` and `swiper` as in [contracts/outputs.md](./contracts/outputs.md).
3. Run `node bin/eventline-axi events <file>` and `node bin/eventline-axi parse <file>`.
   Expected: a `tags` column and a `tags` table with `pair: sorted(swiperId, targetId), swiper: swiperId`.
4. Change `targetId` in `sorted(...)` to `matchId` and run `node bin/eventline-axi validate <file>`.
   Expected: one `unsourced-tag-value` warning on line 1.
5. Add `@tags(swiper: swiperId)` to the recording and validate again.
   Expected: one `tags-on-recording` warning on the branch's line.
6. Try `event a-happened @tags(x: id)`, `@tags()`, `@tags(window: id)` and `@tags(k: concat(a, b))` on a declaration.
   Expected: a parse error on the declaration's line for each.
7. Run `node bin/eventline-axi events examples/billing.dsl` before and after the change.
   Expected: identical output.
8. Run `npm test`, `node scripts/build-rules-doc.js`, `node scripts/build-site.js` and `node scripts/bench.js` (before and after).
