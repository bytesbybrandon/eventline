# Quickstart: deployment service

1. Write a model with `system S { region: eu-west, us-east }`, `service Billing { kind: api, team: payments }`, `service Nightly { kind: scheduler }`, a command and event, a policy on that event with worker `billing`, a policy `every 1 days` with worker `nightly`, and a policy with worker `sweeper`.
2. Run `node bin/eventline-axi diagram deployment <file> -f mermaid`, then `-f dot`.
   Expected: in each region one `Billing` box with `api, team payments` and one `Nightly` box with `scheduler, runs every 1 days`, both drawn as the service (an ellipse in DOT), and a dashed `sweeper` box with `async worker`.
3. Add a policy with worker `BILLING` on the same event.
   Expected: still one `Billing` box per region.
4. Run `node bin/eventline-axi diagrams <file> --links` into a folder and open `deployment.svg`.
   Expected: the Billing box links to `containers.svg#service:billing`, and that box links to context and dataflow and to the board policy.
5. Add `@link(url="https://example.com/runbook")` to the billing policy and redraw.
   Expected: the runbook link shows on the Billing boxes in containers, dataflow and every region.
6. Run `node scripts/bench.js` before and after, `node scripts/build-site.js`, and `npm test`.
