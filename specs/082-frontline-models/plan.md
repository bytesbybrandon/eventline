# Implementation Plan: create and import models in frontline

**Branch**: `feat/frontline-models` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

This plan covers pull request A. B gets its own when the engine's full design is in the app.

## Decisions

1. **eventline's store and session are reused as they are**: `createStore` and `uuidv7` in `products/eventline/site/app/store.js`, and `createSession` and `acceptImport` in `session.js`. They already hold autosave, two tabs, deletion with undo, a failed write and the file rules, with tests. The app bundles two files of that folder the same way today.
2. **frontline's own keys come from a small wrapper around local storage.** It turns the store's `eventline.app.v1.` into `frontline.app.v1.` and shows the store only frontline's keys, so eventline's files do not change and its models are never seen or touched. The store's `meta` holds the id that was open last.
3. **productline's project store is not used.** It holds archline's part of a project and its histories, and the owner wants the two apart.
4. **An example is a draft named "billing copy"** in the session, which the store keeps only once it changes. The page shows the example's own name until then. An opened file and the landing page's edit are kept at once. A kept model that is still called "billing copy" and whose text is billing's again is removed, and the session goes back to the draft; the name says where it came from, so this also holds after a reload.
5. **The copy of an example keeps the editor.** The editor's key stays the same when an example becomes a copy, so the caret and the browser's undo survive. It changes on every other switch, as today.
6. **The menu is a plain button and panel** in frontline's own style, closed by Esc, by a click outside and by a choice. productline's menu brings a library that frontline's build does not hold today.
7. **An id cannot be mistaken for an example**: ids are UUIDs, and examples keep their names in the address.
8. **The landing page keeps its session key.** The app reads it once, makes the copy, and clears it, so the same edit is not copied twice. The landing page already starts afresh on every visit, so going Back shows what it shows today.
9. **The store has no lock**, so two tabs that save in the same instant still meet, as in eventline's app, and the later text stays in storage. eventline's session compares the texts as well as the revisions, so the tab whose text was overwritten asks, as for any other clash.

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
| `src/lib/frontline-models.ts`, `test/frontline-models.test.js` | New: the storage wrapper, a clean file name, and which model an address opens, test first |
| `src/hooks/use-models.ts` | New: eventline's session connected to the page, with its notices and the question before leaving |
| `src/components/frontline/ModelsMenu.tsx` | New: the menu and the file picker |
| `src/components/frontline/DropFile.tsx` | New: the film while a file is over the page |
| `src/examples/frontline/starter.dsl` | New |
| `src/pages/Frontline.tsx`, `ModelPane.tsx`, `src/lib/frontline-view.ts`, `src/hooks/use-kept-model.ts`, `styles/frontline.css` | The menu, the name and Download, the address, reading the landing page's edit once |
| `vite.config.ts`, `scripts/app-suites.js` | Names for `store.js` and `session.js`; the new files are frontline's only |
| `e2e-frontline/` `frontline`, `fixes`, `panes`, `marks`, `landing` and `budget` specs | They edit examples or pick them from the bar, so their steps, titles and addresses change |
| `e2e-frontline/models.spec.ts` | New: every story and edge case, with two tabs and with storage blocked and full |
| The docs page, two READMEs, `PERFORMANCE-STANDARDS.md` | Through docs-steward |

## Risks

- A model lives only in one browser, and clearing the site's data removes it. The page says so, and Download is the way out.
- The example buttons go from one press to two. In return, the bar has room for a person's own models.
