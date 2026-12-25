# Data Model: a live frontline page on the site

## Page result

What `window.frontlinePage.run(text, file)` returns.

| Field | Type | From |
|---|---|---|
| `ok` | boolean | false when the engine threw |
| `message` | string, only when `ok` is false | `parse failed: <file>:<line>: <message>`, or `frontline hit an unexpected error: <message>`, as the CLI words them |
| `counts` | `{ stated_screens, suggested_screens, coverage, gaps, errors, warnings, infos }` | `countsOf` |
| `screens` | `[{ name, kind, used_by, parts }]` | the CLI's `screens` rows |
| `copy` | `[{ screen, trigger }]` | the CLI's `copy` rows |
| `noScreen` | `[{ name, by, line }]` | the CLI's `no_screen` rows |
| `findings` | `[{ kind, severity, rule, message, line }]` | `findingRows` |
| `html` | string | `frontline().html` |

Nothing is stored; each run replaces the last result that parsed.
