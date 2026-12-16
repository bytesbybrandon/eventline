# Quickstart: boundary-arity

Prerequisites: a built copy of this branch; run each model with `node bin/eventline-axi validate <file> -f json` and note the exit code.

1. Validate the issue's model from [spec.md](./spec.md) SC-001.
   Expected: exactly one `boundary-arity` warning, `Command "user -> place" binds boundary Order with 0 arguments, but Order declares 2 keys`, and exit 0.
2. Change the binding to `in Order(id)` and then to `in Order(id, t, extra)`.
   Expected: the message says `1 argument` and `3 arguments` with `2 keys`.
3. Bind `in Order(f(id, t), t)`, `in Order([a, b], "x, y")` and `in Order(tenantId, orderId)`.
   Expected: no `boundary-arity` finding.
4. Bind `in Order(id, )`.
   Expected: the warning says `1 argument`.
5. Declare `boundary Global()` and bind `in Global()`, then `in Global(id)`.
   Expected: none, then one warning with `1 argument` and `0 keys`.
6. Declare `boundary Cart(id)` and bind `in Cart(a, b)`.
   Expected: the warning ends `Cart declares 1 key`.
7. Declare `boundary Order(a)` and `boundary Order(a, b)`, bind `in Order(x)` and `in Order(x, y, z)`; then add `boundary Order(a, b, c)` and bind `in Order()`.
   Expected: no finding for `x`; `3 arguments, but Order declares 1 or 2 keys`; then `0 arguments, but Order declares 1, 2 or 3 keys`.
8. Bind `in Ghost(x)` with no `Ghost` declared.
   Expected: only the `unknown-boundary` error.
9. Declare one command name twice (#62), once `in Order(a, b)` and once `in Order(a)`.
   Expected: one warning, on the second declaration's line.
10. Validate every file in `examples/` and the docs blocks and compare with main.
    Expected: identical findings.
11. Run the catalogue examples through `validate`.
    Expected: bad gives `boundary-arity` and no other warn or error; good gives no warn or error.
12. Run `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `npm test`, `node scripts/bench.js` three times, and measure the gzip size of `site/eventline.js`.
    Expected: tests pass, the check medians meet SC-004, and the bundle is under 60,000 bytes.
