# Quickstart: append conditions

1. Write the dating model from the spec's User Story 1, with `actor user`, `@append(#pair) @conflict(retry=3)` and the `@accept` line.
2. Run `node bin/eventline-axi parse <file> -f json`.
   Expected: `commands[0].append` is `["#pair"]`, `commands[0].conflict` is `{ "action": "retry", "limit": 3 }`, and `commands[0].annotations` has no `append` or `conflict`.
3. Run `node bin/eventline-axi validate <file>`.
   Expected: one `guard-outside-append` warning naming `count(today) >= 100` and `today`, listed as accepted with its reason, and nothing else.
4. Remove the `@accept` line and validate again.
   Expected: the same warning, not accepted.
5. Change `@append(#pair)` to `@append(#match)` and validate again.
   Expected: one `unknown-append-item` error naming `#match` and listing what the command can name.
6. Run `node bin/eventline-axi diagram eventmodel <file> -f mermaid`.
   Expected: the decides-from edge label reads `*, #35;pair, as pairSwipes; *, #35;swiper, window 1d, as today, not in append`; in the board JSON the command's notes end with `append #pair; retry 3`.
7. Try `@conflict`, `@conflict(retry)`, `@conflict(retry=0)`, `@conflict(fail, retry=3)`, `@append`, `@append()` and `@append(#pair) @append(today)`.
   Expected: a parse error on the command's line for each.
8. Put `@append(Account)` on `alice -> withdraw(id) in Account(id) on [deposited*(id)]`, where another command in `Account` records `deposited`, and validate.
   Expected: no finding about the append condition.
9. Run `node bin/eventline-axi validate examples/billing.dsl` and draw each example, before and after the change.
   Expected: identical output except a reworded `command-boundary` or `boundaries` message.
10. Run `npm test`, `node scripts/build-rules-doc.js`, `node scripts/build-site.js` and `node scripts/bench.js` (before and after).
