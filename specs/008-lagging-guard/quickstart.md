# Quickstart: lagging-guard

1. Validate a model with `from [Usernames(username) as names]` and `--[names.taken]--> reject TAKEN`.
   Expected: one `lagging-guard` warning naming the command, `Usernames` and `names.taken`, and no `freshness` hint for that read.
2. Mark the read `@strong` and validate.
   Expected: no `lagging-guard`.
3. Validate `examples/rate-limiter.dsl` and `examples/payment-webhook.dsl` under every rule set.
   Expected: no `lagging-guard`.
4. Run `npm test`, `node scripts/build-site.js` and `node scripts/bench.js`.
