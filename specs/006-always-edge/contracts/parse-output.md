# Contract: parse output

`eventline-axi parse -f json` and `require('eventline').parse(text)` gain one field on every command:

```json
{ "always": null }
```

or, when the command has an always edge:

```json
{ "always": { "emits": [{ "event": "navigation-attempted", "fields": [{ "name": "key" }], "payload": "key" }], "line": 3 } }
```

`branches` never contains the always edge.
The `commands` CLI output lists always events in its `emits` column with the other events, unmarked.
