# Data Model

## StatementKeyword

| Field | Type | Rule |
|---|---|---|
| `word` | string | lowercase, unique |
| `after` | string | regular-expression source for a lookahead on the text after the word |
| `sample` | string | a complete statement the parser accepts as this keyword's declaration, and every editor feature treats as starting with the keyword |
| `declares` | string | the model collection the sample adds to (`actors`, `services`, `views`, `policies`, ...) |
| `asName` | string | a statement using the word as an ordinary name, parsed as a command issued by that word, and treated as a keyword by no editor feature |

Words: `system`, `context`, `actor`, `service`, `boundary`, `view`, `readmodel`, `scenario`, `policy`, `event`, `every`, `cron`, `from`.

Validation: the words equal the `FORMS` statement words in `lib/parser.js`.

## DocsExample

| Field | Rule |
|---|---|
| `file`, `line` | location in `docs/` |
| `kind` | `fragment` or `counterexample` when the first line is that marker comment, else `complete` |
| pass | `complete` blocks parse and have no `error` findings |
