# Quickstart: services in outputs

1. Write a model with `actor Customer { auth: session }`, `service Billing { team: payments, critical }` and `service Mailer`.
2. Run `node bin/eventline-axi actors <file>`, then with `-f text` and `-f json`.
   Expected: Customer as `actor`, then Billing with `team: payments, critical: true` and Mailer with blank attributes, as `service`.
3. Run `node bin/eventline-axi parse <file>`.
   Expected: `counts[7]` with `services: 2`, and a `services[2]{name,attributes}` table after the actors table.
4. Run `npm test` and `node scripts/build-site.js`.
