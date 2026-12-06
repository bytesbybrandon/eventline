# Tasks: Hide unused elements by default

**Input**: Design documents from `specs/001-hide-unused-elements/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Not requested in the feature specification. No test-task generation required beyond the board and site checks listed in Polish.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm the baseline before changing the P0 board path

- [x] T001 Capture the baseline parse/check/board benchmark in scripts/bench.js output before editing lib/diagram/board.js

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared contract and UI shell that all stories depend on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T002 Add the `showUnused` board option (default true) to the render contract in lib/diagram/index.js
- [x] T003 [P] Add a show-unused checkbox control with an accessible label to site/index.html
- [x] T004 [P] Add a show-unused checkbox control with an accessible label to site/app/index.html

**Checkpoint**: Render API accepts the option and both pages contain the control

---

## Phase 3: User Story 1 - Hide read models nothing reads (Priority: P1) 🎯 MVP

**Goal**: Hide unused read models by default and reveal them with the show-unused control

**Independent Test**: A model with one used read model and one unused read model renders only the used one by default; with `showUnused: true` both render with the same ids and edges as before

### Implementation for User Story 1

- [x] T005 [US1] Add a board test that an unused read model is hidden by default and returns when showUnused is true in test/diagram.test.js
- [x] T006 [US1] Add a board test that a read model reached by @trigger remains visible in test/diagram.test.js (data-model.md Usage state.used)
- [x] T007 [US1] Compute used read model ids from command reads, policy reads, policy triggers, and @trigger in lib/diagram/board.js (data-model.md Board element.consumers)
- [x] T008 [US1] Remove unused read model nodes and exclusive edges when showUnused is false in lib/diagram/board.js (data-model.md Usage state.unused)
- [x] T009 [US1] Pass the show-unused option through board rendering calls and keep full-model default when option is omitted in lib/diagram/index.js

**Checkpoint**: User Story 1 is independently functional for read models

---

## Phase 4: User Story 2 - Cascade hiding to events and actors (Priority: P2)

**Goal**: Prune dead branches so hidden read models do not leave orphan events, commands, or actors

**Independent Test**: A model whose event feeds only an unused read model hides that event, its command, and its actor by default; an emitted event with no consumers remains visible

### Implementation for User Story 2

- [x] T010 [US2] Add a board test that a zero-consumer emitted event stays visible in test/diagram.test.js (data-model.md Usage state.kept-gap)
- [x] T011 [US2] Add a board test that pruning removes a dead branch event, command, and actor but keeps a sibling visible command in test/diagram.test.js
- [x] T012 [US2] Prune hidden events, commands, and actors after read-model filtering in lib/diagram/board.js (data-model.md Usage state.kept-gap)
- [x] T013 [US2] Remove empty slices and groups that reference pruned nodes in lib/diagram/board.js

**Checkpoint**: User Stories 1 and 2 both work independently

---

## Phase 5: User Story 3 - One board, no change to the model (Priority: P3)

**Goal**: Make the playground and app share the same persisted preference without changing model meaning or non-board outputs

**Independent Test**: The same model in playground and app hides unused elements by default, remembers the toggle per browser, and leaves validation/CLI/other diagrams unchanged

### Implementation for User Story 3

- [x] T014 [P] [US3] Add a site assertion for the show-unused control in site/index.html within test/site.test.js
- [x] T015 [US3] Read and persist the show-unused checkbox value per browser in site/playground.js (data-model.md Show-unused preference.value)
- [x] T016 [US3] Use browser local storage scope for the preference without writing model or share-link state in site/playground.js (data-model.md Show-unused preference.scope)
- [x] T017 [US3] Redraw the board on toggle and clear selection when the selected node is filtered out in site/playground.js
- [x] T018 [US3] Confirm render options leave non-eventmodel diagrams unchanged in lib/diagram/index.js

**Checkpoint**: All user stories are independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verification and artifact refresh across stories

- [x] T019 [P] Rebuild the generated browser bundle in site/eventline.js with node scripts/build-site.js
- [x] T020 Run board and site tests covering this feature in test/diagram.test.js and test/site.test.js
- [x] T021 Run the full test suite via package.json
- [x] T022 Run the P0 benchmark comparison in scripts/bench.js and record the result in specs/001-hide-unused-elements/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Story 1 (Phase 3)**: Depends on Foundational - MVP
- **User Story 2 (Phase 4)**: Depends on User Story 1 board filtering foundation in lib/diagram/board.js
- **User Story 3 (Phase 5)**: Depends on Foundational; benefits from User Story 1 behavior but remains independently testable
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Starts after Foundational - no dependencies on other stories
- **User Story 2 (P2)**: Starts after US1 - extends the same filter pass but is independently testable
- **User Story 3 (P3)**: Starts after Foundational - uses the filter option and control markup

### Within Each User Story

- Board tests before filter implementation changes
- Model/graph filtering before UI redraw wiring
- UI persistence before final full-suite verification
- Story complete before moving to next priority

### Parallel Opportunities

- T003 and T004 can run in parallel (different HTML files)
- T014 can run in parallel with T015/T016 planning once control markup exists
- T019 can run after code changes settle

---

## Parallel Example: User Story 1

```bash
Task: "Add a board test that an unused read model is hidden by default and returns when showUnused is true in test/diagram.test.js"
Task: "Add a board test that a read model reached by @trigger remains visible in test/diagram.test.js"
```

## Parallel Example: User Story 3

```bash
Task: "Add a site assertion for the show-unused control in site/index.html within test/site.test.js"
Task: "Add the show-unused checkbox control markup to site/app/index.html"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Confirm unused read models hide by default and toggle back on
5. Demo if ready

### Incremental Delivery

1. Setup + Foundational → option and control shell ready
2. User Story 1 → read-model clutter removed (MVP)
3. User Story 2 → dead-branch cascade removes orphan noise
4. User Story 3 → preference persists across playground/app with no model/CLI changes
5. Polish → rebuild, tests, benchmark

### Notes

- [P] tasks = different files, no dependencies
- [USn] label maps task to a specific user story
- Keep library default `showUnused: true`; UI default is filtered
- Do not add dependencies or change parser/rule behavior
