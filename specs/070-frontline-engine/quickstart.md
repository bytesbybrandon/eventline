# Quickstart: frontline engine and CLI

Prerequisites: Node 22 and `npm ci` at the repository root.
Run from `products/frontline/`; the fixtures are copies of `specs/068-frontline/examples/`.

1. Run `node bin/frontline.mjs test/fixtures/billing.dsl`.
   Expected: exit 0, the text in [contracts/frontline.md](./contracts/frontline.md) "Printed text for billing.dsl", and `billing.frontline.html` in the current directory.
2. Open `billing.frontline.html` in a browser.
   Expected: InvoicesPage, InvoiceStatusScreen and OverdueInvoicesScreen as contract 1.5 and spec User Story 1 describe, a "No screen" box, the coverage report, and the numbered model; clicking `:21` on the `AMOUNT_INVALID` state jumps to line 21.
3. Run `node bin/frontline.mjs test/fixtures/billing-front.dsl`.
   Expected: item 3 reads `none` plus the `ALREADY_REFUNDED` note, the page shows "Enter an amount above zero" on the `AMOUNT_INVALID` state, and no `unchecked-namespace` line is printed.
4. Copy `test/fixtures/billing-front.dsl` to a scratch folder, change `reject AMOUNT_INVALID` on line 22 to `reject AMOUNT_NOT_POSITIVE`, and run the CLI on the copy.
   Expected: item 3 names `AMOUNT_NOT_POSITIVE` at line 22 and item 5 names the stale `AMOUNT_INVALID` message at line 21.
5. Run `node bin/frontline.mjs test/fixtures/twitter-ui.dsl`.
   Expected: stated screens HomeScreen, TweetScreen and ProfileScreen, `likeTweet` on HomeScreen and TweetScreen, and item 4 naming UserTimeline on HomeScreen.
6. Run `npm test` at the repository root and `npm run measure` here.
   Expected: both exit 0, the measure step with no function over its tier's limit.
