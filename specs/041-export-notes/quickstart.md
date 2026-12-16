# Quickstart: export notes and Mermaid escaping

1. Run `node bin/eventline-axi diagram eventmodel examples/swipe-right.dsl -f mermaid`, then `-f dot`.
   Expected: the `swipeRight(swiperId, targetId)` node ends with `rejects DAILY_LIMIT if count(today) #62;= 100`, `append #35;pair; retry 3` and `returns Match | swiped-right + position` as separate lines in that order, and `Matches(swiperId)` ends with `awaits swipeRight`; DOT has the same lines with `>=` and `#pair` as written.
2. Save #146's model `user -> a(id) --[x < 3 & y]--> [a-done { id }] --[default]--> [b-done { id }]` and export it as Mermaid.
   Expected: `n2["a-done<br/><i>if x #60; 3 #38; y</i>"]`.
3. Export `examples/payment-webhook.dsl` in every format and compare with main at the merge base 910ae31.
   Expected: SVG and DOT byte-identical; Mermaid differs only in the escaped labels of `n2` and `n3` and any added note lines.
4. Run `npm test`, `node scripts/build-site.js` and `node scripts/bench.js` three times, and gzip `site/eventline.js`.
   Expected: all tests pass, no golden changes, the board stays within the P0 budget, and the bundle stays under 60,000 bytes gzip.
5. Render a label with `<`, `>`, `&` and `#` in Mermaid 11 on a scratch page through Playwright.
   Expected: the four characters show as written, and `<br/>` and `<i>` still break and italicise.
