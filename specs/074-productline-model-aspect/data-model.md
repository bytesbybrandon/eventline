# Data model: The Model aspect, first slice

No stored format changes except `duplicate` (FR-019).
Everything below is in memory, per tab.

## Parse cache (FR-053)

| Field | Type | Rule |
|---|---|---|
| entries | at most 2 of `{ text, model } \| { text, error }` | the newest text replaces the older entry |

A cached model is read, never changed.

## Saved state (FR-017)

`'changed' | 'deleted' | 'storage' | 'draft' | 'saving' | 'saved'`, the first that applies:
`notice.kind === 'conflict'`, `notice.kind === 'deleted'`, `!storageOk`, record not saved, `record.text !== base.text`, else `saved`.

## Menu row

| Field | From |
|---|---|
| `id`, `name`, `updatedAt` | the store's `list()` summary |
| `practice` | `null`, `'finished'`, or `'running'` for running and paused |
| `open` | it is the open project |

A practice row offers Open (read-only, or the link to eventline's app) and Duplicate only.

## Pending delete

`{ id, name, wasOpen, restore }` for 10 seconds after a delete; Undo calls `restore()`, and reopens the project when `wasOpen` and the empty project is untyped.

## Completion list

`{ from, to, items, active }` from `suggest`, or `null` when closed; `names` from the last text that parsed.

## Stored record change

`duplicate(id)` returns a new record `{ id, name: name + ' copy', text, rev: 1, createdAt, updatedAt, project? }` with `project` as stored, except for a practice record, whose copy has no `project` and no `practice`.
