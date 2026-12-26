# Feature Specification: frontline's docs page

**Branch**: `feat/frontline-docs` | **Created**: 2026-12-25 | **Status**: Draft

**Input**: A docs page for frontline, from the design mock's docs page, that covers only what `frontline-axi` 0.1.1 and the live site do today.
The "Docs" links of the landing page and the app then open it.

## Where it lives

At `/productline/frontline/docs/`, as a third page of the app's frontline build, beside the landing page and the app.
archline's docs live the same way, under its own address, and the mock draws this page with frontline's header, type and film.
The docs site under `/productline/eventline/docs/` documents eventline and has another look, so it is not used.

It is one page with a section per topic.
The mock's side list names seven pages, and four of them have nothing to say yet or fit in a section here.

## User Scenarios & Testing

### User Story 1 - Fix a gap frontline reported (Priority: P1)

Someone has a finding from the app or the CLI and wants to know what it means and what to write.

**Why this priority**: it is what the mock's page is for.

**Independent Test**: open the page at a check's anchor; it shows the finding as the engine words it, the model lines it comes from, and the same lines after the fix.

**Acceptance Scenarios**:

1. **Given** the page, **When** a reader opens a check's section, **Then** it shows what the check reads, what clears it, and one example with the engine's own finding before the fix and none after.
2. **Given** a check that skips some elements, **When** the reader reads its section, **Then** it says which ones and how the model says so.

### User Story 2 - Run frontline for the first time (Priority: P2)

Someone with a `.dsl` file wants its screens.

**Independent Test**: copy the page's commands and run them on a `.dsl` file with `frontline-axi` 0.1.1; each does what the page says.

**Acceptance Scenarios**:

1. **Given** the first section, **When** the reader follows it, **Then** they can paste a model in the app, or run the CLI with `npx`, without reading anything else.
2. **Given** the reference section, **When** the reader looks for a command, a flag, an exit code or an annotation, **Then** it is there with its exact form.

### User Story 3 - Get there from the landing page and the app (Priority: P3)

**Independent Test**: press "Docs" on the landing page and in the app; both open the docs page, and its header leads back to both.

### Edge Cases

- A direct load and a reload of `/docs/`, and a link to a section, work on GitHub Pages.
- At 390 px and 320 px wide the page does not scroll sideways; long code lines scroll inside their own box, which the keyboard can reach.
- An unknown address under `/docs/` shows frontline's not-found page.

## Requirements

**Content**

- **FR-001**: The page MUST have these sections: what frontline does, first run in the app and with the CLI, how a model becomes screens, the five checks, the two `front` annotations, the commands with their flags and exit codes, and what frontline does not do yet.
- **FR-002**: Every statement MUST be true of `frontline-axi` 0.1.1 and the live site, and MUST have a row in the statement table below with the file or test that shows it.
- **FR-003**: The five examples MUST be the five gaps of `tool-library.dsl`. The finding, its line, the lines before and the lines after MUST come from the engine and the page's answers when the page is drawn, not from text typed into the page.
- **FR-004**: The commands, flags and rules on the page MUST match what the CLI prints; a test runs the CLI and compares.
- **FR-005**: The page MUST say that the tool library is an example written for frontline, and link to it.
- **FR-006**: The page MUST NOT show a proposal. The front file beside the model, saved layouts, "accepting" a suggested screen, added identity and playing a flow are named only in the last section, as things frontline does not do.

**Page**

- **FR-007**: The page MUST be served at `/docs`, load directly and after a reload, and have its own title.
- **FR-008**: It MUST follow the mock's layout: the header, the summary table, the marked code lines, and the list of sections beside the text on a wide window. The mock's list of other pages is left out, because there are none.
- **FR-009**: "Docs" on the landing page, in its header and its footer, MUST open this page, and the app's header MUST gain the same link.
- **FR-010**: Each section MUST have an anchor. The five checks use their rule ids, so a finding's id leads to its section.
- **FR-011**: axe MUST find no violation at desktop and phone width.

**Build**

- **FR-012**: The page MUST load only when it is opened, and `/docs` MUST stay under the public page ceiling of 200 kB. No ceiling is raised.
- **FR-013**: The new files MUST be listed as frontline's only, and archline's and productline's builds MUST stay byte for byte the same.
- **FR-014**: frontline's README MUST link the docs page, and MUST stop saying that the `npx` lines wait for a first release: 0.1.1 is on npm.

### What the mock's page says, checked

Checked on 2026-12-25 with `frontline-axi` 0.1.1 from npm, whose `src/` and `bin/` are the same as this repository's.

| The mock says | Today | On the page |
|---|---|---|
| There are five checks | True: `frontline-axi rules` | Yes, with the engine's titles |
| Each gap links to its line | In the drawn page, elements link to their line. The CLI prints the line. In the app a gap opens its screen and shows the line. | Says each of these |
| A command clears when it has a `type=ui` trigger | True, and also when it is reached only by an endpoint, CLI or agent trigger, or a worker or policy runs it | Yes, with all of them |
| Declaring the bot as a `service` clears its command | False: a command with a declared service as its actor and no trigger is still reported | Left out. The page gives what works: a policy that runs it, or the trigger that reaches it. |
| A read model clears with a trigger or `@projection` | True | Yes |
| A refusal clears when its code has a message | True. A refusal whose command is on no screen is reported with the command, not here. | Yes, with that detail |
| A list clears when it has empty text | True, for `@query(returns=list)` | Yes. Paged lists are checked while building. |
| "Element the model lost" is about a saved layout | False: there are no saved layouts. The check finds a message for a refusal code the command no longer has. | Rewritten |
| frontline adds the trigger line when you accept a suggested screen | False: it prints the line, and you copy it | Rewritten |
| Messages and empty texts go in a file beside the model | False: they are `@front.message` and `@front.empty` in the `.dsl` | Rewritten |
| The code never appears in the full design | There is no full design; the wireframe shows the code | Left out |

### Statement table

The build adds a row here for every other statement on the page, with its source, before the page is reviewed.

## Success Criteria

- **SC-001**: Every row of both tables names a file, a test or a command output that shows it.
- **SC-002**: Changing the wording of a finding in the engine changes the page with no edit to it.
- **SC-003**: `/docs` is under 200 kB, and the weights of `/` and `/app` change by less than 1 kB.
- **SC-004**: Every shell command on the page runs as written in a folder with a `.dsl` file.

## Clarifications

- **Q1**, for the team lead: does the docs page live at `/productline/frontline/docs/`, in frontline's build?
  Recommended: yes, for the reasons in "Where it lives".

## Out of scope

- A page per topic, search, and docs for anything frontline does not do yet.
- Any change to the engine or the CLI.
- Moving frontline's README onto the page: the README stays the reference for contributors.
