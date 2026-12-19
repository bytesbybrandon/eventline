# Quickstart: always works like finally

1. Write the refund model of issue #185 to `refund.dsl` (an `actor User` line, then the command with one guarded branch and an `always` edge).
2. Run `node bin/eventline-axi validate refund.dsl` from `products/eventline`.
   Expected: no `missing-default`.
3. Add `-[default]-> [refund-requested { requestId, orderId, details }]` and validate again.
   Expected: one `always-repeated` warning naming `refund-requested` and the default branch, on that branch's line.
4. Replace that line with `-[default]-> []` and validate again.
   Expected: neither `missing-default` nor `always-repeated`.
5. Remove the `always` edge and validate again.
   Expected: `missing-default` as on main.
6. Run `npm test` from the root, `node scripts/build-site.js` and `node scripts/build-rules-doc.js` from `products/eventline`, and `node scripts/bench.js` on main and on the branch, alternating.
