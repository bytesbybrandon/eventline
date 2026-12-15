# Data Model: deployment service

No parsed-model entities change.

## Region worker (deployment only)

`{ name, label, sub, kind, triggers }`, one per box drawn in each region.

| Worker | name | label | sub | kind | triggers |
|---|---|---|---|---|---|
| matches no service | as written | as written | `async worker` | `worker` | its policies' trigger events |
| matches a service (any case) | first spelling seen | the service's declared name | `serviceSub(service, s)`, `s` from the spelling that first appears last | `actor` | the trigger events of every spelling |

Box id: `<region>:worker:<name>`.

## Link index additions

- `serviceBox(w)`: `service:<slug(service.name)>` when `w` matches a declared service, else `worker:<w>`.
- `deployBox(w)`: `worker:<first spelling>` when `w` matches a declared service, else `worker:<w>`.
- `spellingsOf(slug)`: every spelling of a service's policy workers, in first-seen order.

## Box line examples

| Service | Policies | Deployment line |
|---|---|---|
| `Billing { kind: api, team: payments }` | one on an event | `api, team payments` |
| `Billing { kind: api, team: payments }` | one `every 1 days` | `api, team payments, runs every 1 days` |
| `Nightly { kind: scheduler }` | one `every 1 days` | `scheduler, runs every 1 days` |
| `Old { kind: internal }` | one on an event | `service` |
| `Billing { kind: api }` | `billing` every 1 days, then `BILLING` on an event | `api` |
