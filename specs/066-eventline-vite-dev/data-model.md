# Data Model: dev server with live reload

No parsed-model entities change.

## Plugin state

- `building`: a build is running.
- `pending`: one more build is queued.
- `edited`: a `site/` file outside `OUTPUTS` changed while the queue was busy.
- `ok`: the exit code of the last finished build was 0.

## Transitions

| Event | State | Action |
|---|---|---|
| `lib/` change | idle | start a build |
| `lib/` change | building | set `pending` |
| `site/` change in `OUTPUTS` | building | none |
| `site/` change outside `OUTPUTS` | building | set `edited` |
| any `site/` change | idle | reload |
| build ends | `pending` set | clear `pending`, start a build |
| build ends | `pending` clear | reload if `ok` or `edited`; print an error if not `ok`; clear `edited` |

## OUTPUTS

`scripts/build-site.js` exports `OUTPUTS`, an array of paths relative to `site/` with `/` separators: `twitter-pure.dsl`, `assets/eventmodel.svg`, one `examples/<name>.dsl` per playground example, `eventline.js`, `format.js`, `diagrams.js` and `playground.js`.
