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
