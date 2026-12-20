# Quickstart: Flows

From `products/eventline`, with the copy's `node_modules` linked:

1. `node bin/eventline-axi parse test/fixtures/flows -f json` and look at `flows`.
   Expected: one flow with five steps, each with `kind` and `context`, the steps from both files.
2. `node bin/eventline-axi parse test/fixtures/flows`.
   Expected: a `flows` table last, steps joined with ` → `.
3. `node bin/eventline-axi validate test/fixtures/flows`.
   Expected: no `flow-step` or `flow-gap` finding.
4. Copy the folder, delete the named policy between `checkout` and `chargeCard`, and validate the copy.
   Expected: one `flow-gap` warning, `flow PlaceOrder: nothing connects checkout to chargeCard`, at the `chargeCard` step's line.
5. Misspell a step and validate.
   Expected: a `flow-step` error with `did you mean`, and no gap finding next to it.
6. `node bin/eventline-axi diagram flow test/fixtures/flows -o flow.svg --links`.
   Expected: one row of five boxes, each with its context, arrows labelled with events or policies, each box linking to `eventmodel.svg#cmd:...`.
7. `node bin/eventline-axi diagrams examples/billing.dsl -o out`.
   Expected: a `skipped flow: No flows declared. ...` line and every other diagram written.
8. `node bin/eventline-axi format test/fixtures/flows --check`.
   Expected: nothing printed, exit 0.
9. `node scripts/build-site.js`, then check the gzip size of `site/eventline.js` is at most 66,000; open the playground with the fixture model, pick the flow, and see its boxes lit.
10. `node scripts/bench.js` on main and the branch, alternating.
11. `npm test` from the repository root.

See [contracts/language.md](./contracts/language.md) and [contracts/outputs.md](./contracts/outputs.md) for the exact forms.
