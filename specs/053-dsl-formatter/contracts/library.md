# Contract: `eventline-axi/format`

```js
const { format, FormatError } = require('eventline-axi/format');
const { text, error } = format(source);
```

- `format(source: string) -> { text: string, error: null | ParseError | FormatError }`.
- Never throws for any string input; touches no file or network.
- `error === null`: `text` is the formatted model, ending in one `\n`; `format(text).text === text`.
- `error instanceof ParseError` (the class exported from `eventline-axi`): `text === source`.
- `error instanceof FormatError`: `text === source`; a formatter bug was caught by the self-check.
- Not exported from `eventline-axi` (`lib/index.js`).
- In the browser, `site/format.js`, loaded after `site/eventline.js`, sets `window.eventlineFormat = { format, FormatError }`.
