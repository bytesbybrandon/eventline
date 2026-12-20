# Data Model: a formatter for .dsl models

No parsed-model entity changes.

- **Format result**: `{ text: string, error: null | ParseError | FormatError }`. On an error, `text` is the input exactly as given.
- **FormatError**: `class FormatError extends Error`, `name` `'FormatError'`; message `format would change the model; the text is unchanged. Please report this with the model.`; it is returned, never thrown.
- **Raw span**: `[start, end)` offsets in the normalised text that bracket counting skips, plus the 0-based lines kept byte for byte and the lines whose trailing whitespace is kept (an opener line).
- **Bracket frame**: `{ level, ctx }`, pushed per opener outside raw text and strings and comments; `ctx` is true for a top-level context's `{`.
- **Line level**: an integer per line; the output indentation is two spaces per level.
- **Model shape for the self-check**: `{ ...model.toJSON(), declarations: model.declarations }` without `line` and `endLine` keys.

State: input text, parsed or `ParseError`; formatted text; reparsed and compared, giving the result or `FormatError`.
