# Quickstart: stable-ids

Run from `products/eventline` unless noted.

1. Parse the issue's example from [spec.md](./spec.md), without its `worker` line until #155 lands, with `node bin/eventline-axi parse -f json`.
   Expected: exit 0, and the nine ids on `contexts[].id`, `boundaries[].id`, `commands[].id`, `actors[].id`, `services[].id`, `events[].declared.id`, `views[].id` and `policies[].id`; no `id` key in any `annotations`.
2. Parse an actor with `{ id: x } @note("n")` and a context with `@note("n")` before `{` and an `id: y` line.
   Expected: `annotations.note` on both, `id` stays in `attributes` and `attrs`, no `id` field.
3. Parse each malformed form of User Story 2 and each forbidden position of FR-007, including a scenario `given` step and a read-model source list.
   Expected: one parse error each with the message for that form or position; the same scenario without `@id` still parses.
4. Validate fixtures F1 to F6 from the spec.
   Expected: the `duplicate-id` and `id-conflict` findings User Story 3 lists, at the stated lines; the F1 model still draws with `diagram board`.
5. Validate F7 under `core`, `eventmodeling`, `slicerm` and `workshop`.
   Expected: no `id-coverage` under core; `3 of 5 commands have no id, starting with command cancel (line 3)` as info under the other three.
6. Compare `parse -f json` and `validate -f json` for every file in `examples/` and `site/examples/` with the copies saved from main.
   Expected: byte-identical; `UPDATE_GOLDENS` is not used.
7. Run `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, then `npm test` from the repository root, then `node scripts/bench.js` three times at a quiet time, and measure the gzip size of `site/eventline.js`.
   Expected: tests pass, bench within noise of the baseline in plan.md, bundle under 60,000 bytes gzip.
