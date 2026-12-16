# Contract: `KEYWORDS` export

`require('eventline').KEYWORDS` and `window.eventline.KEYWORDS` are a frozen array of `StatementKeyword` records as defined in [data-model.md](../data-model.md).

- Order is display order only.
- Adding a keyword is a minor change; removing or renaming one, or changing its `after` shape, is a breaking change for editor integrations.
- The list carries regular-expression sources, not compiled expressions, so it stays serializable.

# Contract: docs example markers

A fenced example in `docs/` whose first line is `// fragment` or `// counterexample` is not required to parse.
Every other example the docs site renders as eventline must parse and check with no error findings.
