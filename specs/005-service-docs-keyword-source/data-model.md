# Data Model: statement keywords

## StatementKeyword

| Field | Type | Rule |
|---|---|---|
| `word` | string | lowercase, unique in the list |
| `after` | string | regular-expression source for a lookahead on the text after the word; empty means a word boundary only |
| `sample` | string | a line every editor feature must treat as starting with this keyword |
| `notKeyword` | string or null | a line using the word as an ordinary name, which no editor feature may treat as the keyword |

Words: `system`, `actor`, `service`, `context`, `boundary`, `view`, `readmodel`, `scenario`, `policy`, `event`.

Validation: the set of `word` values equals the parser's statement words minus `every`, `cron` and `from`.

No state transitions; the list is static data.
