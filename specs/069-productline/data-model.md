# Data Model: the project store

The record and its `project` field are as the spec's "Lane C1: the store contract" gives them; this page adds the in-memory shapes.

## Stored

- `eventline.app.v1.model.<id>`: `{ id, name, text, rev, createdAt, updatedAt, practice?, project? }`.
- `eventline.app.v1.index`: the id list, kept as eventline's store keeps it.
- `productline.v1.meta`: `{ last?: id, archline?: '<8 hex digits>' }`.

## In memory

- **Opened project**: `{ record, project: 'none' | 'ok' | 'newer' | 'damaged', readOnly }`, where `readOnly` is true for a finished practice attempt.
- **Write**: `write(base, next)`, both full records; the result is `{ ok: true, record }` or `{ ok: false, reason, parts?, current? }`.
- **Architecture opened**: `{ ok, from: 'text' | 'drawn' | null, diagnostics, unplaced, doc? }`.
- **Undo step**: `{ before, after }`, two full records; the list holds at most 100 steps.
- **Burst**: the record at its start, the latest record, and a pending scheduler cancel.
- **Link read**: `{ kind: 'play' | 'share' | 'project' | 'archline' | 'none' | 'invalid', record?, id?, reason? }`, with `long: true` when the link is over 6,000 characters.
- **File read**: `{ ok: true, record }`, or `{ ok: false, reason }` with reasons `too-large`, `unreadable`, `arch-alone`, `unpaired`, `archline-refused`.
