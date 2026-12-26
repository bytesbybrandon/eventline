# Feature Specification: frontline's docs page

**Branch**: `feat/frontline-docs` | **Created**: 2026-12-25 | **Status**: Approved by the team lead on 2026-12-25 with [plan.md](./plan.md)

**Input**: A docs page for frontline, from the design mock's docs page, that covers only what `frontline-axi` 0.1.1 and the live site do today.
The "Docs" links of the landing page and the app then open it.
The same pull request gives productline's front page its own icon, as a separate commit.

## Which pages can be filled

The mock draws one page, "Coverage checks", and names seven others.

| Page in the mock | Can today's features fill it? | First release |
|---|---|---|
| Coverage checks | Yes, after four corrections (see "What the mock says") | **Yes** |
| Your first screens | Yes: open the app, or run three `npx` lines | **Yes** |
| Suggested screens | Yes: frontline suggests a screen and prints the `@trigger` line to copy | **Yes** |
| Command line | Yes: seven ways to run it, five exit codes | **Yes**, the CLI's own help; exit codes stay in the README |
| From model to screen | Yes, but the README's "What it draws" already says it | No, linked |
| The front file | No file exists. The facts are two lines in the model, `@front.message` and `@front.empty`. | No page; checks 3 and 4 show the two lines |
| Add your identity | No: frontline takes no colours, fonts or logo | No |
| Play a flow | No: frontline plays nothing | No |

**Recommended first release: one page, at `/productline/frontline/docs/`, with the four "Yes" rows as its sections.**
Each section is a few lines and its examples, so four separate pages would be mostly navigation.
It lives in frontline's build, as archline's docs live in archline's; the docs site under `/productline/eventline/docs/` documents eventline.

## Where the text lives

Each fact has one owner, and the other places print it, link to it, or are compared with it by a test.

| Text | Owner | Docs page | CLI | README |
|---|---|---|---|---|
| The five checks: id, title, why, fix | `RULES` in `products/frontline/src/front.js` | prints it | prints it (`rules`) | lists the titles; a test compares them |
| Commands and flags | `COMMANDS` in `products/frontline/bin/cli.mjs` | shows the output of `frontline-axi help`, taken when the site is built | prints it | keeps its table; a test compares the commands |
| Findings and the lines that clear them | the engine, run on `tool-library.dsl` | prints them | prints them | none |
| What each check skips, and other notes | the docs page | owner | none | links to the page |
| What frontline draws, exit codes | the README | links to it | none | owner |

## User Scenarios & Testing

### User Story 1 - Fix a gap frontline reported (Priority: P1)

**Independent Test**: open the page at `#list-without-empty`; it shows the check, the finding as the engine words it, the model line it is about, and the line that clears it.

1. **Given** any of the five checks, **When** a reader opens its section, **Then** it shows the CLI's title, reason and fix, one real finding, the line before and the line after.
2. **Given** a check that skips some elements, **When** the reader reads its section, **Then** it says which ones and how the model says so.

### User Story 2 - Run frontline for the first time (Priority: P2)

**Independent Test**: copy the page's commands and run them on a `.dsl` file with the published `frontline-axi`; each does what the page says.

### User Story 3 - Get there from the landing page and the app (Priority: P3)

**Independent Test**: "Docs" on the landing page and in the app opens the page, and its header leads back to both.

### Edge Cases

- A direct load, a reload and a link to a section work on GitHub Pages.
- At 390 px and 320 px wide the page does not scroll sideways; long code lines scroll in their own box, which the keyboard can reach.

## Requirements

- **FR-001**: The page MUST have four sections: your first screens, coverage checks, suggested screens, command line.
- **FR-002**: Every finding, model line, `@trigger` line and command output on the page MUST come from the engine or the CLI, never from text typed into the page. A test runs them on `tool-library.dsl` and checks that each example's gap is reported before its fix and not after.
- **FR-003**: Each note the page owns, such as what a check skips, MUST have a test that runs a small model through the engine.
- **FR-004**: The text MUST have the owners in "Where the text lives", with the README comparisons as tests in `products/frontline/test/`.
- **FR-005**: The page MUST NOT mention a proposal: no front file, saved layout, accepted suggestion, identity or flow.
- **FR-006**: The page MUST say that the tool library is an example written for frontline, and name the version it describes, read from the package.
- **FR-007**: `/docs` MUST load directly and after a reload with its own title, follow the mock's layout without its list of other pages, and have an anchor for each section and each check, using the rule id.
- **FR-008**: "Docs" in the landing page's header and footer MUST open this page, and the app's header MUST gain the same link.
- **FR-009**: axe MUST find no violation at desktop and phone width.
- **FR-010**: The page MUST load only when it is opened, and `/docs` MUST stay under the public page ceiling of 200 kB. No ceiling is raised.
- **FR-011**: archline's and productline's builds MUST stay byte for byte the same.
- **FR-012**: The README MUST link the page, and MUST stop saying that the `npx` lines wait for a first release.
- **FR-013**: productline's front page MUST use productline's icon, copied by the pages build from `products/productline/app/src/icons/productline.svg`, with no second copy in the repository and a test that the right icon ships.

## What the mock says, checked

Checked on 2026-12-25 with `frontline-axi` 0.1.1 from npm, whose `src/` and `bin/` are the same as this repository's.

| The mock says | Today |
|---|---|
| Each gap links to its line | The CLI prints the line, the app opens the gap's screen and shows the line, and only the drawn page links to lines |
| Declaring the bot as a `service` clears its command | False. A worker or policy that runs it does, or an endpoint, CLI or agent trigger. |
| "Element the model lost" is about a saved layout | False. It finds a message for a refusal code the command no longer has. |
| frontline adds the trigger line when you accept a suggested screen | False. It prints the line, and you copy it. |
| Messages and empty texts go in a file beside the model | False. They are lines in the `.dsl`. |

The rest of its claims hold, with two details to add: the empty-text check also covers `@query(returns=page)`, and a refusal whose command is on no screen is reported with the command.

## Success Criteria

- **SC-001**: Changing a rule's text or a finding's wording in the engine changes the page with no edit to it.
- **SC-002**: Adding a command to the CLI and not to the README fails a test.
- **SC-003**: `/docs` is under 200 kB, and `/` and `/app` change by less than 1 kB each.
- **SC-004**: Every shell command on the page runs as written.

## Out of scope

- A page per topic, search, and any change to the engine or the CLI.
