# Requirements Checklist: event to command edges

**Purpose**: Test whether the requirements for #103 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is it specified which `on [...]` facts get an edge and which do not (facts with no event box, processors)? [Completeness, Spec §FR-001, §FR-003, §FR-006]
- [ ] CHK002 Is the legend entry's text, position and the condition for showing it specified? [Completeness, Spec §FR-002]
- [ ] CHK003 Is the content of the `checks` note specified for both the partial case and the case where every fact has an edge? [Completeness, Spec §FR-003]
- [ ] CHK004 Are the routes for an event to the right of the command and for the command's own event both specified? [Completeness, Spec §FR-005]
- [ ] CHK005 Are the changes to the Mermaid export, the DOT export, the data flow diagram and the containers diagram each stated? [Completeness, Spec §FR-007]
- [ ] CHK006 Is the docs/ARCHITECTURE.md rule change stated, including what stays true for processors? [Completeness, Spec §FR-006]

## Clarity

- [ ] CHK007 Is the dotted style defined precisely enough to tell it from the dashed read in SVG, Mermaid and DOT? [Clarity, Spec §FR-002, §FR-007]
- [ ] CHK008 Is the label for every combination of `*`, window and alias unambiguous, including a window written as a name rather than a duration? [Clarity, Spec §FR-004]
- [ ] CHK009 Is it clear which label wins when one command reads the same event more than once? [Clarity, Spec §FR-004, Edge Cases]
- [ ] CHK010 Is "shortened as the log to read model edge is" for the data flow label defined by reference to existing behaviour? [Clarity, Spec §FR-007]

## Consistency

- [ ] CHK011 Do the "One rule" bullets in docs/ARCHITECTURE.md stay consistent with keeping unrecorded facts as a note? [Consistency, Spec §FR-003, §FR-006]
- [ ] CHK012 Are the acceptance scenarios and success criteria consistent with the clarified answers (labels, return arrow, note)? [Consistency, Spec §User Stories, §SC-001, §SC-002]
- [ ] CHK013 Is the out-of-scope list (#102, #104, language) consistent with the requirements? [Consistency, Spec §Out of scope]

## Measurability

- [ ] CHK014 Can each success criterion be checked by a test or a command against a named example? [Measurability, Spec §SC-001 to §SC-004]
- [ ] CHK015 Are the golden regeneration and P0 bench obligations stated as verifiable PR contents? [Measurability, Spec §FR-008, §FR-010]
