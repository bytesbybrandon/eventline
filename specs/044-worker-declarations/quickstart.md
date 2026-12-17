# Quickstart: worker-declarations

Run from `products/eventline` unless noted.

1. Parse `worker w`, `worker w { concurrency: 4 }`, `worker w @note("x")` and `worker w { a: 1 } @note("x")` with `parse -f json`.
   Expected: one `workers` entry each with `name`, `attributes`, `notes` and `line`, and `annotations` only for the annotated two.
2. Parse `context Billing { worker w }`.
   Expected: the worker has `context: "Billing"`.
3. Parse `worker w` twice.
   Expected: parse error `worker w is declared twice (first on line 1); a worker is declared once across the model` at line 2.
4. Parse the five keyword-table policy rows and `worker` alone on a line followed by `foo -> x -> cmd()`.
   Expected: the same policies and the same error as on main.
5. Validate `worker mailer` with `service Mailer`, then with `actor mailer`.
   Expected: one `worker-kind-conflict` error each, naming a service or an actor and both lines.
6. Validate `worker audit-worker` with no policy running it, then with `@accept(rule="worker-unused", reason="later")`.
   Expected: one `worker-unused` warning, then the same finding marked accepted and no `accept-unused`.
7. Validate a model declaring `notification-worker` whose policy `NotifyOnPayment` runs `fanout-worker`, under `core` and `eventmodeling`; then a model declaring no worker, and one where the worker is a declared service.
   Expected: one `worker-undeclared` info only in the first model under `eventmodeling`.
8. Run `actors` in TOON, text and JSON on a model with workers and on `examples/twitter-pure.dsl`.
   Expected: a `workers` table and `{actors, workers}` JSON for the first; output identical to main for the example.
9. Build the board for a model with one worker an unnamed policy runs, one only a named policy runs and one no policy runs, with `showUnused` true and false.
   Expected: the run worker keeps its box, the named-only worker has none, the unused worker has a `pol:` box labelled `worker` after the last column with its notes in the tooltip, hidden when `showUnused` is false.
10. Compare `parse -f json`, `validate` under every profile and the board for every file in `examples/` with main.
    Expected: identical; only the two "Unexpected" parse-error goldens change.
11. Run `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `npm test` from the repository root, `node scripts/bench.js` three times on a quiet machine, and measure the gzip size of `site/eventline.js`.
    Expected: tests pass, bench within noise of the baseline, bundle under 60,000 bytes.
