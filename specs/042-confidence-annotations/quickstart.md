# Quickstart: confidence-annotations

1. Validate the issue's model from [spec.md](./spec.md) (`level="banana"` on the command and its recording).
   Expected: one `confidence-placement` naming `command "user -> place"` and one `confidence-level` naming `order-placed` and `banana`, both warn at line 1, exit 0.
2. Validate a model with `@confidence(level="low")` on a boundary, a read model, an unnamed event-triggered policy, `policy Ship = ...`, `every 5 minutes @confidence(...) -> w -> go()` and an event declaration.
   Expected: one `confidence-placement` per statement at its line, naming `policy on "..."`, `policy Ship` and `policy on "every 5 minutes"` for the policies.
3. Validate recordings with `level="high"`, `"medium"` and `"low"`, with and without `reason` and `asOf`, in a command branch, a policy rule and an `always` edge.
   Expected: no confidence finding.
4. Validate recordings with `@confidence`, `@confidence()`, `@confidence(reason="x")`, `level="LOW"`, `level=low`, `@confidence(level="low", colour="red")`, `@confidence("low")`, `@confidence<low>` and two `@confidence` annotations.
   Expected: one `confidence-level` each with the problems FR-006a lists, except `level=low`, which is valid.
5. Validate a statement with `@cost(...)`, `@ops(...)` or `@team("x")`.
   Expected: no new finding.
6. Validate and draw every file in `examples/` and `site/examples/` and compare with main.
   Expected: identical findings and diagrams; guarantee goldens unchanged.
7. Run `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `npm test` and `node scripts/bench.js` three times, and measure the gzip size of `site/eventline.js`.
   Expected: tests pass, bench within noise of the baseline in plan.md, bundle under 60,000 bytes.
