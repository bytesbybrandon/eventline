# Implementation Plan: create and import models in frontline

**Branch**: `feat/frontline-models` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

This plan covers pull request A. B gets its own when the engine's full design is in the app.

## Decisions

1. **One key per model.** `frontline.v1.model.<id>` holds `{ name, text, at }`. The list is read from the keys, so no index can disagree with the models. `frontline.v1.last` holds the id that was open last.
2. **productline's project store is not reused.** It holds archline's part of a project, histories and conflict parts, and the owner wants the two stores apart. frontline needs read, write, list and delete.
3. **The decisions are pure and the hook is thin.** `src/lib/frontline-models.ts` takes a storage object: accept a file, name a copy, clean a file name, list, and save. `src/hooks/use-models.ts` connects it to the page.
4. **A save compares first.** It writes only when the stored text is the one this tab last read or wrote. Otherwise it keeps this tab's text under a new id. Storage has no lock, so two saves in the same instant can still meet; a saved model would then hold the later one.
5. **The copy of an example keeps the editor.** The editor's key stays the same when an example becomes a copy, so the caret and the browser's undo survive. It changes on every other switch, as today.
6. **The menu is a plain button and panel** in frontline's own style, closed by Esc, by a click outside and by a choice. productline's menu brings a library that frontline's build does not hold today.
7. **An id cannot be mistaken for an example**: ids are UUIDs, and examples keep their names in the address.
8. **The landing page keeps its session key.** The app reads it once, makes the copy, and clears it, so the same edit is not copied twice.

No dependency is added, and nothing changes in `products/frontline`.

## The starter

```
system Notes {
  event-naming: kebab
}

actor Writer { auth: session }

boundary Note(noteId)

Writer -> addNote(noteId: id, text: text) in Note(noteId)
  @trigger(type=ui, name="NotesPage", part="Add a note")
  --[text is empty]--> reject NOTE_EMPTY
  --[default]--> [note-added { noteId, text }]

readmodel NoteList(noteId: id) = [note-added*(noteId)] => { text: text }
  @query(returns=list)
  @trigger(type=ui, name="NotesPage", part="Notes")

flow WriteANote "A writer adds a note and sees it" {
  addNote, NoteList
}
```

## Files

| File | Change |
|---|---|
| `src/lib/frontline-models.ts`, `test/frontline-models.test.js` | New: the decisions above, test first |
| `src/hooks/use-models.ts` | New: the open model, saving, other tabs, the unload question when storage fails |
| `src/components/frontline/ModelsMenu.tsx` | New: the menu and the file picker |
| `src/components/frontline/DropFile.tsx` | New: the film while a file is over the page |
| `src/examples/frontline/starter.dsl` | New |
| `src/pages/Frontline.tsx`, `ModelPane.tsx`, `src/lib/frontline-view.ts`, `src/hooks/use-kept-model.ts`, `styles/frontline.css` | The menu, the name and Download, the address, reading the landing page's edit once |
| `vite.config.ts`, `scripts/app-suites.js` | The new files are frontline's only |
| `e2e-frontline/models.spec.ts` | New: every story and edge case, with two tabs and with storage blocked and full |
| The docs page, two READMEs, `PERFORMANCE-STANDARDS.md` | Through docs-steward |

## Risks

- A model lives only in one browser, and clearing the site's data removes it. The page says so, and Download is the way out.
- The example buttons go from one press to two. In return, the bar has room for a person's own models.
