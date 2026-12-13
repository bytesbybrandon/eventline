# Contract: `KEYWORDS` export

`require('eventline').KEYWORDS` (and `window.eventline.KEYWORDS` from `site/eventline.js`) is a frozen array of `StatementKeyword` records as defined in [data-model.md](../data-model.md).

- Order is display order and has no meaning for matching.
- Adding a keyword is a minor change; removing or renaming one is a breaking change for editor integrations.
- Consumers build their own anchored patterns; the list carries no compiled regular expressions so it stays serializable.
