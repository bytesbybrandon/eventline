# Quickstart: default-guard-validation

1. Validate the issue's model from [spec.md](./spec.md) (default, default, later).
   Expected: one `duplicate-default` at branch 2 and one `default-not-last` at branch 3, both warn, exit 0.
2. Validate `user -> choose(id) --[]--> [choice-made { id }]`.
   Expected: one `empty-guard` and today's `missing-default`.
3. Validate `--[ ]-->` and `--[ /* x */ ]-->` followed by a default.
   Expected: one `empty-guard` each, nothing else among the four rules.
4. Validate `small, small, default`.
   Expected: one `duplicate-guard` at branch 2 naming branch 1.
5. Validate `default, then --[]-->`, and `small, default, small`.
   Expected: only `default-not-last` on the last branch in each.
6. Validate two blocks of `user -> choose(id)` that each end in a default, and the `issue-62` models from `test/board-crossings.test.js`.
   Expected: none of the four rules.
7. Validate a command with `--[always]-->` after its default.
   Expected: none of the four rules.
8. Validate `policy P = x-done { id } --[]--> w -> two(id)` with a `two` command.
   Expected: `policy-guard` as on main, none of the four rules.
9. Validate and draw every file in `examples/` and compare with main.
   Expected: identical findings and diagrams.
10. Run `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `npm test` and `node scripts/bench.js`, and measure the gzip size of `site/eventline.js`.
    Expected: tests pass, bench within noise of the baseline in plan.md, bundle under 60,000 bytes.
