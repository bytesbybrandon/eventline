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
| `screens` (engine) | the engine's `screens`, plain (no model elements), for drawing | `frontline().screens` |
| `coverage` | `[{ id, entries, findings }]`, plain, for the gap counts per screen | `frontline().coverage` |
| `system` | string or null | `model.system.name` |

## Page state

- `text`: the textarea's value.
- `ui`: `{ model, screen, state, size, full }`; `model`, `screen`, `state` and `size` are in the address.
- `shown`: the last result with `ok: true`.
- `status`: the status line: a summary of `shown`, or the last error.
- `stale`: true when the last run failed and `shown` is from an earlier text.

Nothing is stored between visits.

## Screen state

What `statesOf(screen)` returns, in order: `{ id, label, gap }`.

| id | label | gap when |
|---|---|---|
| `normal` | Normal | never |
| `lag:<part>` | Catching up | never (a convention: `@update(async)`) |
| `empty:<part>` | Empty `<part>` | the list part's `empty` is null |
| `reject:<code>` | `<code>` | the refusal's `message` is null |
