# Data Model: dev server with live reload

No parsed-model entities change.

## Plugin state

- `building`: a build is running.
- `pending`: one more build is queued.
- `edited`: a `site/` file outside `OUTPUTS` changed while the queue was busy.
- `ok`: the exit code of the last finished build was 0.
- `snapshot`: for each `OUTPUTS` path, the mtime and size the file had when the last build ended, or none.

## Transitions

| Event | State | Action |
|---|---|---|
| `lib/` change | idle | start a build |
| `lib/` change | building | set `pending` |
| `site/` change in `OUTPUTS` | building | none |
| `site/` change outside `OUTPUTS` | building | set `edited` |
| `site/` change in `OUTPUTS`, file matches `snapshot` | idle | none: a late event of the build |
| any other `site/` change | idle | reload |
| Vite's own `full-reload` (has a `path`) | any | drop it |
| build ends | `pending` set | clear `pending`, start a build |
| build ends | `pending` clear | take `snapshot`; reload if `ok` or `edited`; print an error if not `ok`; clear `edited` |

Paths are compared as `normalizePath(path.relative(site, file))`.

## OUTPUTS

`scripts/build-site.js` exports `OUTPUTS`, an array of paths relative to `site/` with `/` separators: `twitter-pure.dsl`, `assets/eventmodel.svg`, one `examples/<name>.dsl` per entry of its `EXAMPLES` list, `eventline.js`, `format.js`, `diagrams.js` and `playground.js`.
Each entry is a named path constant, and every `writeFileSync` and `copyFileSync` in its `main()` writes to one of those constants through one helper, so the list is the source of the writes.
A unit test checks that `OUTPUTS` holds exactly the destinations of those calls.
