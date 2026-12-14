# Data Model: service team

No parsed-model entities change.
A service's team is read from `service.attributes.team`: a non-empty string after trimming is the team; anything else is no team.

## Output rows

- `actors` row: `{ kind, name, auth, tier, mfa, scope, team, attributes }`; `team` is `''` for an actor and for a service with no team; `attributes` never contains `team`.
- `parse` services row: `{ name, team, attributes }`, with the same rules.

## Diagram box line for a declared service

| Team | Scheduled policy worker | Line |
|---|---|---|
| yes | no | `team <team>` |
| yes | yes | `team <team>, runs <schedule>` |
| no | no | `service` |
| no | yes | `service, runs <schedule>` |

The schedule part appears only in containers and dataflow; context shows `team <team>` or `service`.
