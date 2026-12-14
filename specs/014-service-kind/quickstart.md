# Quickstart: service kind

1. Write a model with `actor Customer { auth: session }`, `service Billing { kind: api, team: payments }`, `service Mailer { kind: worker }`, `service Ledger { team: finance }` and `service Old { kind: internal }`, a command issued by each service, and a policy that runs `every 1 days` with worker `billing`.
2. Run `node bin/eventline-axi validate <file>`.
   Expected: one `service-kind` warning, on Old's line, listing `api, worker, scheduler, gateway`.
3. Run `node bin/eventline-axi actors <file>`, then with `-f text` and `-f json`.
   Expected: a `component` column after `team`; Billing `api`, Mailer `worker`, Old `internal`, Ledger and Customer blank; no `kind` in any `attributes` cell.
4. Run `node bin/eventline-axi parse <file>`.
   Expected: `services[4]{name,team,component,attributes}` with `Billing,payments,api,`, `Mailer,,worker,`, `Ledger,finance,,` and `Old,,internal,`.
5. Run `node bin/eventline-axi diagram <kind> <file> -f mermaid` for `context`, `containers` and `dataflow`.
   Expected: context shows `api, team payments`, `worker`, `team finance` and `service`; containers and dataflow show one Billing box with `api, team payments, runs every 1 days`.
6. Change Old to `{ kind }`, then `{ kind: }`, then `{ kind: API }`.
   Expected: the first two give no warning and a blank `component`; `API` warns and shows `API` in `component`; all three draw `service`.
7. In the app editor, type `service Billing { kind: s`.
   Expected: completion offers only `scheduler`, without forcing. Inside `actor User { kind: ` nothing from the kind list is offered.
8. Type `serv` and pick `service`.
   Expected: `service  { team: name }` with the caret after `service `.
9. Run `node scripts/bench.js` and the `suggest` timing before and after, `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, and `npm test`.
