# Runbook: archline

Local-only MVP. No hosted deploy.

## Deploy

N/A (local static). Serve locally:

`npx -y serve .`

## Run

Run tests and serve UI:

`node --test`
`npx -y serve .`

## Restore

Restore from JSON export via UI (Import JSON). No server command.

`npx -y serve .`

## Rotate

No secrets/keys to rotate.

`node --test`

## Alerts

### Local error

Signal: status bar shows error.
Action: check browser console and rerun `node --test`.

## Rollback

Reset baseline in UI (Reset baseline). Re-import known-good JSON.

`node --test`
