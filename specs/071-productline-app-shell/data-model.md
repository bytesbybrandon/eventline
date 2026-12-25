# Data Model: productline's app shell and the early test

The saved record is spec 069's, unchanged; see its "Lane C1: the store contract".
This feature adds only what one tab holds in memory, its preference keys and its timing marks.

## Tab state (`src/hooks/use-project.ts`)

| Field | Type | Meaning |
|---|---|---|
| `record` | project record, or an unsaved draft `{ name, text }` | what is on screen |
| `base` | project record or null | the record this tab last read or wrote; every write starts from it |
| `lastGood` | string or null | the last text of this project that drew (research R5) |
| `opened` | `openArchitecture` result or null | the diagram on screen: `{ ok, from, diagnostics, unplaced, doc? }`; null while Architecture is off |
| `shown` | `ArchDocument` or null | the last document that drew, kept on screen while `opened` fails |
| `history` | `createHistory` instance | the project's one undo list (spec 069 FR-018) |
| `notice` | one of the notices below, or null | what the app must show about the last store result |
| `storageOk` | boolean | false after a `storage` result, until a write works again |
| `readOnly` | boolean | true for a finished practice attempt |
| `unreadable` | `'newer'`, `'damaged'` or null | the `project` field cannot be read; Architecture is not offered |

Notices:

| Notice | From | On screen | Choices |
|---|---|---|---|
| `conflict` | a `conflict` result, from a write or from the flush before another tab's record (research R7) | a dialog naming the parts, this tab's text still in the box | "Keep this tab's version" (`keepMine`), "Load the other one" (`loadTheirs`) |
| `deleted` | a `deleted` result, or a `storage` event that removed the record | a message | "Save as a new project" (`create` with name, text and `project`) |
| `storage` | a `storage` result | "Not saved" in the header and one message | none; work goes on in memory |
| `practice` | `open` returned `practice`, or `#project=` names nothing | a message | none; a new project opens |

## Model-only and workspace

- Architecture is on exactly when `record.project.architecture.on` is true and `unreadable` is null.
- The text box's value is `record.text`; a key marks `pl:key`, runs `create` first when the record is unsaved (research R7), then `history.edit(before, after)`, and restarts the 140 ms redraw timer.
  When `create` returns `storage`, the record stays an unsaved draft with the new text, the `storage` notice shows, `history.edit` does not run, and the next key tries `create` again.

## Actions and the burst

Every action below starts with `history.flush()` and stops on `conflict` or `deleted`, with that notice; none records an undo step before its own write's result is known (research R7).

| Action | After the flush |
|---|---|
| Undo, redo | `history.undo()` or `history.redo()`, then `store.apply(from, to)` |
| An Architecture change | the steps of research R6 |
| Add or Hide Architecture | `store.write(base, turnOn(current))` or `hide(current)`, then `history.change` |
| Pick or create another project | open it; the old project's list is dropped |
| A record from another tab | research R7, changed parts against the record on screen before the flush |

A burst write that worked adopts `mine` on screen and its `record` as `base`, and reopens the shown document (research R7).

## Writing an Architecture change

`commit(next: ArchDocument)` maps the document to the project (research R6):

```js
// after history.flush() worked: `current` is the record on screen after the flush, `from` the document the action started from
const { arch, positions, history } = JSON.parse(encodeDocument(next));
const known = new Set(from.history.map((e) => e.id));
const a = current.project.architecture;
const after = { ...current, project: { ...current.project, architecture: { ...a, text: arch, positions, timeline: [...(a.timeline ?? []), ...history.filter((e) => !known.has(e.id))] } } };
```

then `store.write(base, after)`, and only when it worked, `history.change(current, after)` (research R6).

## Preference keys (`src/lib/preferences.ts`)

| Name | archline's build | productline's build |
|---|---|---|
| `animate` | `archline.animate` | `productline.v1.ui.animate` |
| `drawer.left` | `archline.drawer.left` | `productline.v1.ui.drawer.left` |
| `drawer.right` | `archline.drawer.right` | `productline.v1.ui.drawer.right` |

`productline.v1.meta` gains the field `last`, the id of the project opened most recently, written by `store.setMeta({ last })` each time a project opens.

## Timing marks

| Mark | Set by | When |
|---|---|---|
| `pl:key` | the Model text box | each input event |
| `pl:drawn` | `Workspace`, in an effect, in productline's build only | after the canvas renders a new view |

## Tests (`e2e-productline/`)

| Spec | Covers |
|---|---|
| `model-only.spec.ts` | US1 scenario 1, the project list (US5), a new project saved on the first key, `#project=` in the address |
| `add-architecture.spec.ts` | US1 scenarios 2 and 3, the Model panel open at 1280 px and 390 px |
| `follow.spec.ts` | a burst's timeline entry kept through a box moved after it (research R6); US2 scenarios 1 (in-page timing on `billing.dsl` and `twitter-pure.dsl`, the largest example), 2, 3, 4, 5 and the retyped name |
| `undo.spec.ts` | US2 scenario 6, Ctrl+Z inside and outside the text box |
| `reload.spec.ts` | US3 scenarios 1 and 2, the second after a burst on text that draws has ended |
| `tabs.spec.ts` | US3 scenarios 3 (in-page timing), 4 and 5; the undo list emptied when the other tab changed a text while this tab had a step and a burst (research R7) |
| `store-results.spec.ts` | a `create` refused by full storage and retried on the next key, storage full, deleted in another tab, `newer`, `damaged`, running and finished practice, a `#project=` naming nothing |
| `archline-keys.spec.ts` | US4 scenario 3 |
| `edges.spec.ts` | empty model, Architecture added on text that does not parse, invalid `.arch` text after a model edit |
| `accessibility.spec.ts` | axe on the Model alone and on the workspace |
