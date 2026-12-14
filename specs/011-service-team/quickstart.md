# Quickstart: service team

1. Write a model with `actor Customer { auth: session }`, `service Billing { team: payments, critical }`, `service Mailer`, a command issued by each of `billing` and `mailer`, and a policy that runs `every 1 days` with worker `billing`.
2. Run `node bin/eventline-axi actors <file>`, then with `-f text` and `-f json`.
   Expected: a `team` column after `scope`; Billing has `team: payments` and `attributes: critical: true`; Mailer and Customer have a blank team.
3. Run `node bin/eventline-axi parse <file>`.
   Expected: `services[2]{name,team,attributes}` with `Billing,payments,critical: true` and `Mailer,,`.
4. Run `node bin/eventline-axi diagram <kind> <file> -f mermaid` for `context`, `containers` and `dataflow`.
   Expected: context shows `team payments` on Billing and `service` on Mailer; containers and dataflow show one Billing box with `team payments, runs every 1 days` and one Mailer box with `service`.
5. Change Billing to `{ team }`, then `{ team: }`.
   Expected: Billing shows `service, runs every 1 days` and a blank team.
6. In the app editor, type `serv` and pick `service`.
   Expected: `service  { team: name }` with the caret after `service `.
7. Run `node scripts/bench.js` before and after, `npm test`, and `node scripts/build-site.js`.
