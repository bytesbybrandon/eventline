# Requirements Checklist: event to command edges

**Purpose**: Test whether the requirements for #103 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is it specified which `on [...]` facts get an edge and which do not (facts with no event box, processors)? [Completeness, Spec §FR-001, §FR-003, §FR-006] (Reviewer: §Edge Cases says a fact nobody records has no event box, but board.js `triggerEvent` gives an assumed or declared event a box when a policy starts on it, so §FR-001 and §FR-003 do not say whether such a fact gets an edge or stays in the note.)
- [x] CHK002 Is the legend entry's text, position and the condition for showing it specified? [Completeness, Spec §FR-002]
- [x] CHK003 Is the content of the `checks` note specified for both the partial case and the case where every fact has an edge? [Completeness, Spec §FR-003]
- [x] CHK004 Are the routes for an event to the right of the command and for the command's own event both specified? [Completeness, Spec §FR-005]
- [x] CHK005 Are the changes to the Mermaid export, the DOT export, the data flow diagram and the containers diagram each stated? [Completeness, Spec §FR-007]
- [ ] CHK006 Is the docs/ARCHITECTURE.md rule change stated, including what stays true for processors? [Completeness, Spec §FR-006] (Reviewer: §FR-006 names only the line "No edge runs from an event into a command or a processor", not the next line "A command's `on [...]` facts are a `checks ...` note", which also becomes wrong, and it does not give the new rule's wording.)

## Clarity

- [ ] CHK007 Is the dotted style defined precisely enough to tell it from the dashed read in SVG, Mermaid and DOT? [Clarity, Spec §FR-002, §FR-007] (Reviewer: §FR-002 gives the SVG dash only as an example, and §FR-007 asks for a Mermaid `linkStyle` dash pattern "unlike a read" without a value, while reads already export as `-.->` with no `linkStyle`.)
- [x] CHK008 Is the label for every combination of `*`, window and alias unambiguous, including a window written as a name rather than a duration? [Clarity, Spec §FR-004]
- [ ] CHK009 Is it clear which label wins when one command reads the same event more than once? [Clarity, Spec §FR-004, Edge Cases] (Reviewer: §FR-004 says the first fact's label wins, but §Edge Cases says `addEdge` already dedupes, and its key includes the label, so two facts with different labels would give two edges.)
- [x] CHK010 Is "shortened as the log to read model edge is" for the data flow label defined by reference to existing behaviour? [Clarity, Spec §FR-007]

## Consistency

- [ ] CHK011 Do the "One rule" bullets in docs/ARCHITECTURE.md stay consistent with keeping unrecorded facts as a note? [Consistency, Spec §FR-003, §FR-006] (Reviewer: §FR-006 leaves the "One rule" bullet "Facts nobody emits show ... in the command's `checks` note, not as nodes" untouched, though an assumed event a policy starts on has a node and would now get an edge.)
- [x] CHK012 Are the acceptance scenarios and success criteria consistent with the clarified answers (labels, return arrow, note)? [Consistency, Spec §User Stories, §SC-001, §SC-002]
- [x] CHK013 Is the out-of-scope list (#102, #104, language) consistent with the requirements? [Consistency, Spec §Out of scope]

## Measurability

- [x] CHK014 Can each success criterion be checked by a test or a command against a named example? [Measurability, Spec §SC-001 to §SC-004]
- [x] CHK015 Are the golden regeneration and P0 bench obligations stated as verifiable PR contents? [Measurability, Spec §FR-008, §FR-010]
