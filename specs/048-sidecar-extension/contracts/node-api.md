# Contract: `eventline-axi/node`

```js
const { load } = require('eventline-axi/node');
const { model, text, files, locate, overlays, sources } = load(target, { extensions });
```

- `target`: a `.dsl` file or a folder; `extensions`: `@productline/kernel` definitions, optional.
- Throws the parse error naming the file, as today, or the kernel's `KernelError` when the extension set cannot load.
- `overlays`: one per loaded namespace from inline annotations, blocks and sidecars; carrier findings are not returned: run `check(model, { extensions })` on this `model` for them.
- `sources.locate('model', line, endLine)` for a joined line; `sources.locate(<sidecar name>, line, endLine)` for a sidecar line.
- `check()` on a model from `parse()` reads no sidecars, so the same text can check differently; use `load()` for files.
- `require('eventline-axi')` does not export `load`.
