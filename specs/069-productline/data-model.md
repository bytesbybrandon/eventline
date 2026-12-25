# Data Model: the project store

The record and its `project` field are as the spec's "Lane C1: the store contract" gives them; this page adds the in-memory shapes.

## Stored

- `eventline.app.v1.model.<id>`: `{ id, name, text, rev, createdAt, updatedAt, practice?, project? }`.
- `eventline.app.v1.index`: the id list, kept as eventline's store keeps it.
- `productline.v1.meta`: `{ last?: id, archline?: '<8 hex digits>' }`.

## In memory

- **Opened project**: `{ ok: true, record, readOnly, project: { ok: true } | { ok: false, reason: 'newer' | 'damaged' } | null }`, where `readOnly` is true for a finished practice attempt and `project` is null without one; `{ ok: false, reason: 'practice' }` for a running or paused attempt, `{ ok: false, reason: 'deleted' }` for a missing record.
- **Write**: `write(base, next)`, both full records; the result is `{ ok: true, record }` or `{ ok: false, reason, parts?, current? }`.
- **Architecture opened**: `{ ok, from: 'text' | 'drawn' | null, diagnostics, unplaced, doc? }`.
- **Undo step**: `{ before, after }`, this tab's own versions, not the merged result, so undo reverts only this tab's change; the list holds at most 100 steps, and `undo()` and `redo()` give `[from, to]` for the store's `apply`.
- **Burst**: the record at its start, the latest record, and a pending scheduler cancel.
- **Link written**: `{ ok: true, hash, long }` or `{ ok: false, reason: 'empty' }`.
- **Link read**: `{ kind: 'play' | 'share' | 'project' | 'archline' | 'none' | 'invalid', record?, id?, reason? }`.
- **File read**: `{ ok: true, records }`, or `{ ok: false, reason }` with reasons `too-large`, `unreadable`, `arch-alone`, `unpaired`, `archline-refused`.
