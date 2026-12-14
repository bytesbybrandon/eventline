# Data Model: service kind

No parsed-model entities change.
A service's kind is read from `service.attributes.kind`: a non-empty string after trimming is the kind; anything else is no kind.
An allowed kind is one of `SERVICE_KINDS`: `api`, `worker`, `scheduler`, `gateway`.

## Output rows

- `actors` row: `{ kind, name, auth, tier, mfa, scope, team, component, attributes }`; `kind` is `actor` or `service`; `component` is the service's kind as written (valid or not), `''` for an actor and for a service with no kind; `attributes` never contains `team` or `kind`.
- `parse` services row: `{ name, team, component, attributes }`, with the same rules.

## Diagram box line for a declared service

| Allowed kind | Team | Scheduled policy worker | Line |
|---|---|---|---|
| yes | yes | no | `api, team payments` |
| yes | yes | yes | `api, team payments, runs every 1 days` |
| yes | no | no | `worker` |
| yes | no | yes | `scheduler, runs every 1 days` |
| no | yes | no | `team payments` |
| no | yes | yes | `team payments, runs every 1 days` |
| no | no | no | `service` |
| no | no | yes | `service, runs every 1 days` |

"No allowed kind" covers no kind, a bare or empty kind, and an invalid kind.
The schedule part appears only in containers and dataflow; context never shows it.

## Finding

`{ severity: 'warn', rule: 'service-kind', message: 'Service <name> has kind "<value>". Use api, worker, scheduler, gateway.', line: <service line> }`

## Completion item

`{ label: <value>, kind: 'service kind', insert: <value>, caretOffset: <value length> }`
