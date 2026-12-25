# Data Model: a live frontline page in the app

## Page result

What `runFrontline(text)` in `src/lib/frontline.ts` returns.

| Field | Type | From |
|---|---|---|
| `ok` | boolean | false when the engine threw |
| `message` | string, only when `ok` is false | `parse failed: model.dsl:<line>: <message>`, or `frontline hit an unexpected error: <message>`, as the CLI words them |
| `counts` | `{ stated_screens, suggested_screens, coverage, gaps, errors, warnings, infos }` | `countsOf` |
| `screens` | `[{ name, kind, used_by, parts }]` | `screenRows().screens` |
| `copy` | `[{ screen, trigger }]` | `screenRows().copy` |
| `noScreen` | `[{ name, by, line }]` | `screenRows().noScreen` |
| `findings` | `[{ kind, severity, rule, message, line }]` | `findingRows` |
| `html` | string | `frontline().html` |

## Page state

- `text`: the textarea's value.
- `shown`: the last result with `ok: true`.
- `status`: the status line: a summary of `shown`, or the last error.
- `stale`: true when the last run failed and `shown` is from an earlier text.

Nothing is stored between visits.
