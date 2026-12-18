# Data Model: extension blocks

## Extension block

`{ namespace, text, line, endLine }` on `model.extensionBlocks`, in written order.

| Field | Type | Meaning |
|---|---|---|
| `namespace` | string, id form | the namespace that owns the block, never `eventline` |
| `text` | string | the text between `{` and its matching `}` as written, comments, spacing and line breaks kept, line endings as `\n`; `""` for `{}` |
| `line` | integer | the line of `extension`, which is also the line of `{` and the text's first line |
| `endLine` | integer | the line of the closing `}` |

In `parse -f json` the list is `extensionBlocks`, after `workers`, present only when a model has a block.

## Namespaced annotation (from #157)

`{ namespace, name, raw, line }`, unchanged in JSON, plus a non-enumerable `at`: the offset of its `@` in the model text, used only to order inline entries as written.

## Keyword entry

```js
{ word: 'extension', after: String.raw`[ \t]+[\w-]+[ \t]*\{`, sample: 'extension arch {\n}', declares: 'extensionBlocks' }
```

## Extension step result (Node-side)

`run(model, extensions)` returns:

| Field | Shape |
|---|---|
| `loaded` | `Set` of loaded namespaces |
| `findings` | `{ severity, rule, namespace, tier, message, line }` each, mapped by `check` as #157 maps them |
| `overlays` | `{ <ns>: { namespace, elements: { <key>: { <name>: value } }, statements: [{ ..., source }] } }` for each loaded namespace |
| `factSources` | `{ <ns>: { <key>: { <name>: { file, line, endLine } } } }`, the source of each element fact |

`source.file` is `undefined` in this issue; #159 sets it.

## Findings for blocks

| Case | rule | namespace | tier | line |
|---|---|---|---|---|
| the extension reports a line | `parse` | the extension's | `invariant` | the reported line inside the block |
| a reference that does not resolve | the kernel's (`reference-broken`, `reference-ambiguous`) | `kernel` | `invariant` | the line inside the block |
| no block parser, or a non-list return | `carrier-unsupported` | `kernel` | `invariant` | the block's line |
| the block parser throws | `parse` | the extension's | `invariant` | the block's line |
| namespace not loaded | `unchecked-namespace` | (eventline finding) | (core) | the earliest annotation or block |

## Parse errors

| Case | Message | Line |
|---|---|---|
| inside a context | `An extension block goes at the top level, outside any context` | the block's |
| namespace not in the id form | `"<ns>" is not a namespace; use lowercase letters, digits and -, starting with a letter, at most 64 characters` | the block's |
| `eventline` | `extension eventline is reserved; eventline's own statements need no block` | the block's |
| no matching `}` | `Unclosed "{", found ...` | the `{`'s |
