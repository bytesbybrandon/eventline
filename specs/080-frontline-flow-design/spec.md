# Feature Specification: frontline plays a flow and draws the full design

**Feature Directory**: `specs/080-frontline-flow-design`

**Created**: 2026-12-25

**Status**: Spec and plan approved by the team lead on 2026-12-25

**Input**: The owner decided on 2026-12-25 to build everything in frontline's mocks that was left out to keep the first version small.
This spec is the engine's side, `products/frontline` (`frontline-axi`, MIT): what the mock's app and landing page show and the engine cannot give yet.
The app's side comes after it, in a spec of its own.

## Summary

frontline can already say which screens a model has and what they lack.
After this work it can also:

1. play a declared flow, stop by stop;
2. say how many of its checks pass, not only which fail;
3. draw the same screens as a clickable full design, with labels made for people;
4. draw that design in a brand read from a `tokens.json`;
5. place cards, side-by-side parts, filters, row buttons and links between screens;
6. show example values where the model's scenarios hold some.

Nothing is guessed silently.
Each thing drawn comes from a line of the model, from the tokens file, or from a frontline convention that this spec names.

## What the model already states

This table answers, for each part of the mock, what feeds it.

| In the mock | What the model states today | What this spec adds |
|---|---|---|
| Play a flow | `flow` lists the steps; `@trigger` puts each step on a screen; a branch lists what is recorded | nothing in the language |
| "N of M checks pass" | everything the five checks look at | nothing in the language |
| Labels for people | the names of screens, commands, read models and fields | a naming convention |
| Brand | nothing | a `tokens.json` beside the model |
| Cards instead of a table | nothing | `@front.cards` on the list |
| Two parts side by side | nothing | `@front.aside` on the part that goes in the side column |
| A filter above a list | the list's own key, as in `ToolCatalogue(category: text)` | nothing in the language |
| A button on each row | the command's boundary key and the list's fields | nothing in the language |
| A value from the signed-in person | nothing | `@front.session(accountId)` on the command or read model |
| Open a screen from a row | nothing | `@front.opens("ToolPage")` on the list |
| A back link | nothing | nothing more: it is the other end of `@front.opens` |
| Example rows and values | only what a scenario written as steps holds | nothing in the language |

`front` is the namespace frontline already owns, and contract 068 (decision 2) already puts layout choices there.

The mock's README lists seven questions its hand-written screens left open; these are the answers.

| Left open by the mock | Answer |
|---|---|
| 1. Who reads a read model | Not stated by the model, and it stays the gap "who reads it not stated"; such a screen is in nobody's navigation and is reached from the overview, a flow or a row |
| 2. A parameter that comes from the session | Not stated; `@front.session(accountId)` on the command or read model says it (FR-034). A parameter that comes from a row is FR-032 |
| 3. An id with no source, as in `refundInvoice(invoiceId)` | Stays an input the person types and a reported gap, since nothing in the model supplies it |
| 4. A list with no `@query` | Stays the gap "one, list or page not stated", drawn as a record; the mock's guess is not copied |
| 5. A model with no flow | `play` says so and shows the form of the line (FR-007) |
| 6. Units and labels | Labels follow one convention (FR-012); units stay out |
| 7. No example data | Examples come from scenarios, else grey bars (FR-035, FR-036) |

## User Scenarios & Testing

### User Story 1 - Walk a flow from start to finish (Priority: P1)

An engineer with a model that declares a flow wants to see the order in which people meet its screens, what each person presses and what that records.

**Why this priority**: it is the part of the prototype that needs no design choice, and it finds missing screens and missing keys on its own.

**Independent Test**: run `frontline-axi play` on the tool library example and compare the stops with the flow in the model.

**Acceptance Scenarios**:

1. **Given** the tool library example with `flow BorrowTool { ToolDetails, reserveTool, MyLoans }`, **When** it is played, **Then** there are two stops: ToolPage, where the Member sees ToolDetails, presses reserveTool and `tool-reserved` is recorded, and MyLoansPage, where MyLoans is seen and nothing is pressed.
2. **Given** `twitter-ui.dsl` with `flow PostATweet { postTweet, TweetDetails }`, **When** it is played, **Then** the second stop is TweetScreen with the gap "which TweetDetails to open is not stated: nothing before it gives tweetId", as contract 068 section 1.4 says.
3. **Given** `billing.dsl`, which declares no flow, **When** it is played, **Then** the answer is that the model has no flow, with the form of the line to add, and the command succeeds.
4. **Given** a flow with a step that a policy runs, **When** it is played, **Then** that stop has no screen and says a policy runs it.
5. **Given** a flow with a step that only a suggested screen offers, **When** it is played, **Then** the stop names the suggested screen, marked as suggested.

---

### User Story 2 - See how much is covered (Priority: P2)

An engineer wants to see progress, such as "18 of 23 checks pass" for the tool library example, instead of only the list of what is missing.

**Why this priority**: it is small, and the mock's coverage panel is built around it.

**Independent Test**: on every fixture, the passing and failing checks add up, and the failing ones equal today's findings.

**Acceptance Scenarios**:

1. **Given** the tool library example, **When** it is checked, **Then** the result says 18 of 23 checks pass, and its five findings are the other five.
2. **Given** `billing.dsl` with the message for `AMOUNT_INVALID` written, **When** it is checked, **Then** 2 of 5 pass where 1 of 5 did: writing a message never makes the total grow.

---

### User Story 3 - Click through the full design (Priority: P1)

An engineer without a designer wants the same screens as people would see them, to click through and show to someone else.

**Why this priority**: it is the second of the two levels the brief decided.

**Independent Test**: write the design page for the tool library example, open it with the network off, and reach every screen, every state and every stop of the flow by clicking.

**Acceptance Scenarios**:

1. **Given** a model and no tokens file, **When** the design is drawn, **Then** the page uses frontline's plain theme and says that no tokens file was given.
2. **Given** a screen with a refusal that has no message, **When** its refused state is opened, **Then** the gap is shown in red where the message would be, never made-up words.
3. **Given** a model with a flow, **When** the reader starts it, **Then** the button to press next is marked, pressing it opens the next stop, and the last stop says the flow is complete.

---

### User Story 4 - Use the brand (Priority: P2)

A team has a `tokens.json` from its design tool and wants the design in its own colours, type, spacing and corners.

**Why this priority**: it changes how the design looks and not what it says, so the plain theme is useful before it.

**Independent Test**: draw one model with no tokens, with each of the mock's two token files, and with a file full of mistakes.

**Acceptance Scenarios**:

1. **Given** the mock's tool library tokens, **When** the design is drawn, **Then** every value in the file is used and no element moves to another screen or another place in the order.
2. **Given** a file whose text on its accent colour is too faint to read, **When** the design is drawn, **Then** that text is drawn in black or white, whichever reads better, and the result names the pair, its contrast and the change.
3. **Given** a file with a wrong value, **When** the design is drawn, **Then** nothing is written and every wrong token is named with what was expected.
4. **Given** the starter file, **When** a person changes its accent colour by hand and draws, **Then** the design uses that colour and everything else looks as it did.
5. **Given** a file that sets only the accent colour, **When** the design is drawn, **Then** the rest stays plain, and the result lists which values are plain.

---

### User Story 5 - Say how screens are laid out and joined (Priority: P2)

An engineer wants the catalogue as cards, the reserve form beside the details, and a tool to open from its card.

**Why this priority**: most of it needs one word from the author each, and the design is readable without it.

**Independent Test**: add the front facts to the tool library example and compare the drawn screens with the mock.

**Acceptance Scenarios**:

1. **Given** `@front.opens("ToolPage")` on ToolCatalogue, **When** the design is drawn, **Then** each catalogue row opens ToolPage, and ToolPage has a link back to CataloguePage.
2. **Given** `@front.opens("ToolPge")`, which no screen is called, **When** the model is checked, **Then** the check for names the model no longer has reports it.
3. **Given** `ToolCatalogue(category: text)` as a list, **When** the design is drawn, **Then** a Category filter stands above it.
4. **Given** `twitter-ui.dsl`, **When** HomeScreen is drawn, **Then** each Timeline row has a likeTweet button that takes the row's tweetId, as contract 068 section 1.4 says.

---

### User Story 6 - See the model's own examples (Priority: P3)

An engineer who has written scenarios as steps wants their values on the screens in place of grey bars.

**Why this priority**: no example model in the repository has such a scenario today, so few readers would see it at first.

**Independent Test**: draw a model with one such scenario and find its values, each with the scenario it came from, and nothing else.

**Acceptance Scenarios**:

1. **Given** `when reserveTool(toolId: "t-014", pickupOn: "2027-01-08")` in a scenario, **When** the form is drawn, **Then** the pickup input holds 2027-01-08 and names the scenario.
2. **Given** a model with no such scenario, **When** the design is drawn, **Then** values are grey bars, and the page says once that the model holds no examples.

### Edge Cases

- A flow step on two screens: the stop stays on the screen the flow is already on when that is one of them; otherwise it takes the first one the model names and says the others are possible.
- Two steps in a row on one screen, a read model and then a command, are one stop.
- A flow step that names nothing, or names two things: the stop has no screen and says so.
- A command with `@trigger(type=cli)` in a flow: the stop has no screen and names the trigger's type.
- Two flows, or a flow name given on the command line that the model lacks.
- A command two lists on one screen could each supply: no row button is drawn, and it stays a form.
- A tokens file that is not JSON, that uses a loop of aliases, a colour with transparency, a colour space other than sRGB without a hex value, a name with no `$value`, or text that would break out of a style.
- A tokens file in which none of frontline's names appear.
- A name that becomes empty once its ending is removed, such as a screen called `Page`.
- A model with no screens at all.

## Requirements

### Functional Requirements

**Playing a flow**

- **FR-001**: The engine MUST give, for each declared flow, its ordered stops.
  Each stop holds its screen and whether the model states or frontline suggests that screen, who is there, the read models seen, the command pressed or none, the events recorded, the flow steps it covers, and its gaps.
- **FR-002**: Steps MUST be joined into one stop only when a screen holds them all and at most one command is pressed, and that command is the last of them.
- **FR-003**: When a stop could be on several screens, the engine MUST use the screen the flow is already on, the last one a stop had, if it is one of them, else the first one named in the model, and in that second case MUST add a gap that names the others.
- **FR-004**: A stop with no screen MUST say why: a policy, worker or service runs it, only another kind of trigger reaches it, it is marked `@projection`, or the name does not lead to one element of the model.
- **FR-005**: The events recorded MUST be those of the command's success branch, as the wireframe already chooses it, and its `always` events; a refusal records nothing.
- **FR-006**: When a stop after the first shows a read model whose key is an id, or has no stated type, and nothing earlier in the flow gives that key, the stop MUST carry the gap that which one to open is not stated.
  Earlier read models give their key and fields, commands give their parameters and the fields they record, and policies give what they pass on.
- **FR-007**: `frontline-axi play <model> [<flow>]` MUST print the flows and their stops.
  With no flow it says so, shows the form of a flow line and exits 0; an unknown flow name exits 2 and lists the names there are.

**Checks that pass**

- **FR-008**: Each of the five checks MUST give what it looked at and passed beside what failed, with the same details for both.
  What each one looks at:

  | Check | Looks at |
  |---|---|
  | A command a person starts that no screen offers | every command a person starts, except those only another kind of trigger reaches |
  | A read model meant for people that no screen shows | every read model not marked `@projection`, and any on a screen; "cannot tell" counts as not passing |
  | A refusal code with no message | every refusal of a command, on each stated screen that offers it |
  | A list with no empty state | every list or page, on each stated screen that shows it |
  | A screen element that names something the model no longer has | every name a front fact uses; a name the model has is found but not counted, and a name it lacks counts as not passing |

- **FR-009**: On every model, checks counted minus checks passed MUST equal the number of coverage findings the engine reports.
- **FR-010**: `check` MUST print "N of M checks pass" for everything counted, its JSON MUST carry both numbers for each of the five, and `check --all` MUST also list the passing checks, and the names front facts use that the model has, marked as not counted.
  The home view's counts MUST carry both numbers.
  `check -f text` stays the contract's report, word for word.

**The full design**

- **FR-011**: The engine MUST draw any one screen as the full design, for a given state and a given flow stop, and MUST draw a whole page from them, from the same screen data the wireframe uses.
- **FR-012**: Labels MUST be made from the model's names by one stated convention: drop an ending `Page`, `Screen` or `Id`, split words at capitals, `-` and `_`, and write them as a sentence.
  When nothing would be left, the name is kept as written.
- **FR-013**: The states drawn MUST be the normal one, one for each refusal, one for each list when empty, and one for each `@update(async)` read model that has not caught up.
  The words for the last one are a frontline convention.
- **FR-014**: A missing message or empty state, and a suggested screen, MUST be marked in red on the design as they are in the mock.
  Every other gap stays in `check`, and the page says how many there are and how to list them.
- **FR-015**: The page MUST be one file that loads nothing from the network and runs no script, and every screen, state and flow stop MUST be reachable by clicking links in it.
- **FR-016**: `frontline-axi design <model> -o <file.html>` MUST write that page and say what it wrote, which theme it used and what it changed.
  It takes `--tokens <tokens.json>` once FR-018 lands, and it MUST refuse to overwrite the model or the tokens file.
- **FR-017**: With no tokens file, the design MUST use frontline's plain theme, whose values are the mock's defaults, and MUST say that no tokens file was given.

**The tokens file**

- **FR-018**: The engine MUST read a W3C design tokens file for these 29 names, the mock's 18 and the 11 the owner's answer to decision 4 made room for, and no others:

  | Name | Kind |
  |---|---|
  | `color.canvas`, `color.surface`, `color.text`, `color.muted`, `color.border`, `color.accent`, `color.on-accent`, `color.nav`, `color.on-nav`, `color.danger`, `color.danger-soft` | color |
  | `font.body`, `font.heading` | fontFamily |
  | `font.heading-weight`, `font.body-weight`, `font.strong-weight` | fontWeight |
  | `font.title-size`, `font.body-size`, `font.small-size`, `font.section-size`, `font.title-spacing`, `radius.control`, `radius.card`, `border.width`, `size.control`, `size.content`, `space.unit` | dimension |
  | `font.line-height` | number |
  | `shadow.card` | shadow |

- **FR-019**: It MUST accept each value in the standard's form (2025.10), and in a short form a person can write by hand, which is the one the mock's files use:

  | Kind | The standard's form | Also accepted |
  |---|---|---|
  | color | an object with `colorSpace` and `components`: `srgb` is read from its components, any other space from its `hex` | `"#rrggbb"` |
  | dimension | `{ "value": 16, "unit": "px" }`, in `px` or `rem` | `"16px"`, `"1rem"`, and a plain number, read as `px` |
  | fontFamily | one name, or a list of names | nothing more |
  | fontWeight | a number from 1 to 1000, or one of the standard's names, in its exact case | nothing more |
  | number | a number | nothing more |
  | shadow | one object with `color`, `offsetX`, `offsetY`, `blur` and `spread` | `"none"` |

  The "also accepted" column is frontline's own addition: the standard defines only the first form.
  Sizes MUST NOT be negative, but for `font.title-spacing` and a shadow's offsets and spread, and a colour MUST be opaque, but for a shadow's.
  Each size and number MUST lie in a range that keeps the page usable, with `rem` counted as 16 px:

  | Name | Range |
  |---|---|
  | `font.body-size`, `font.small-size` | 10 to 32 px |
  | `font.section-size` | 10 to 64 px |
  | `font.title-size` | 10 to 128 px |
  | `font.title-spacing` | -8 to 32 px |
  | `font.line-height` | 1 to 3 |
  | `radius.control`, `radius.card` | 0 to 9999 px |
  | `border.width` | 0 to 16 px |
  | `size.control` | 24 to 96 px |
  | `size.content` | 320 to 3840 px |
  | `space.unit` | 0 to 32 px |
  | a shadow's `offsetX`, `offsetY`, `spread` | -200 to 200 px |
  | a shadow's `blur` | 0 to 200 px |

  A font name MAY hold letters, digits, spaces and `. _ + ( ) ' & -`.
- **FR-020**: The kind of a token MUST come from its `$type`, its own or its nearest group's, and never from its value, as the standard says.
  frontline adds one thing: at its own names `$type` MAY be left out, because the name already says the kind.
  A stated `$type` that differs is a problem, except that `number` is taken for a dimension or a weight.
- **FR-021**: A value MAY be an alias in curly braces, such as `{brand.green}`, through any number of steps, so a tool's own names can be pointed at frontline's names.
  An aliased token with a `$type` MUST have the kind the name needs.
  When one group is read as the whole file (FR-041), an alias MUST be looked up in that group first and then from the top of the file.
- **FR-041**: When none of frontline's names stands at the top of the file and exactly one top-level group holds some of them, that group MUST be read as the whole file, and the result MUST name it.
  Penpot's documentation shows such a set name on top.
  When several groups hold some, that is a problem that lists them.
- **FR-042**: Every problem MUST be reported in one run, and each message MUST name the key, what was found there and what to write instead, with an example of the right form.
  The problems are: not JSON; none of frontline's names present; a name with no `$value`, such as `"accent": "#0a6349"`; a wrong kind; a value in a form FR-019 does not list, such as `rgb(...)`, `#abc`, an eight-digit hex or `2em`; an alias to nothing, a loop of aliases; and `$ref` or `$extends` on the way to a name, which are part of the standard and which frontline says it does not read.
  Any problem means nothing is drawn, and the command exits 1.
- **FR-043**: The engine MUST give a starter file, which is the plain theme written with all 29 names in the short form, and MUST write any set of the 29 values as such a file.
  Reading back a file it wrote MUST give the same values.
- **FR-044**: `frontline-axi tokens` MUST list the 29 names with their kinds and plain values.
  With a file it checks that file, and prints each value, where it came from, and the contrast of each pair; with `-o <tokens.json>` it writes the starter, and it MUST refuse to write over a file that exists.
- **FR-045**: No text that readers see, such as the README, the docs or help, may say that a design tool is supported until a test reads a real export from it.
- **FR-022**: Only values that passed FR-019 MUST reach the page, written out again by frontline and never copied through, so a tokens file can add no other style, script or network address.
  A tokens file MUST style the drawn screens only, never the page or the app around them.
  Every text that comes from the model, such as a name, a message, an empty state, a flow's description or an example value, MUST be escaped wherever the design puts it, for a drawn screen as for the whole page.
- **FR-023**: Names the file leaves out MUST keep the plain theme's values, and the result MUST list them.
  Tokens frontline does not use MUST be counted, and the ones inside `color`, `font`, `radius`, `border`, `shadow`, `size` and `space` MUST be named, so a misspelt `color.acent` is seen.
- **FR-024**: The page MUST name the fonts and MUST NOT load them; the result says they show only where they are installed.
- **FR-025**: Text MUST reach a contrast of 4.5 to 1 with what is behind it, for text and muted text on the canvas, for both on the surface, and for on-accent on accent, on-nav on nav and danger on danger-soft.
  A text colour that falls short on one of those MUST be drawn there in black or white, whichever contrasts more, and the result MUST name the pair, its contrast and the colour used.
  A brand's background colours are never changed.
- **FR-026**: The marks frontline adds, for focus and for the next button to press, MUST be visible on any brand colour.

**Layout and links**

- **FR-027**: `@front.cards` on a list read model MUST draw it as cards in the design; without it, a list is a table.
- **FR-028**: `@front.aside` on a command or read model MUST place it in a side column on its screens; a screen with no such part is one column, and on a narrow screen every part is in one column.
- **FR-029**: `@front.opens("<screen>")` on a list read model MUST make each row open that screen, and that screen MUST show a link back to each screen that opens it.
  A screen opened this way is left out of the navigation, as in the mock, when another screen in that person's navigation leads to it; otherwise it stays, so nobody loses the way to a screen of theirs.
  A screen no one is said to use, with rows that open a person's screen, is in that person's navigation, as the mock's catalogue is in the member's.
- **FR-030**: Movement between screens MUST come only from a flow, from `@front.opens` and from the navigation among one person's screens.
  This changes contract 068's rule 11, which names the flow alone.
  frontline MUST NOT infer a link from matching key names.
- **FR-031**: A list's key whose type is stated and is not `id` MUST be drawn as a filter above it, since the model says the list is asked for by that value; an id is not typed by a person, so it is not a filter.
- **FR-032**: A command MUST be drawn as a button on each row of a list on its screen when the parameter that names its boundary is an id, or has no stated type, and is a field of that list.
  Among several such lists, the one the command reads with `from [...]` is used; if that does not leave exactly one, the command stays a form.
  It also stays a form when a record on the screen has that parameter as its key, since it acts on that record, and when the author marks it `@front.aside`.
  A command that records an event the list is built from, and reads nothing first (no `on`, no `from`), stays a form too: it adds a row and does not act on one.
  The row gives the command that parameter and its other id parameters that are fields of the list; a person types the rest.
- **FR-033**: The check for names the model no longer has MUST also cover the screen in `@front.opens` and the parameters in `@front.session`.
  `@front.cards` or `@front.opens` on a read model that is not a list, and a row that lacks the key of the screen it opens, MUST be reported among the other gaps.

- **FR-034**: `@front.session(<parameter>, ...)` on a command or read model MUST say that those parameters come from the signed-in person.
  They are not drawn as inputs, are not reported as typed, and are not asked for by FR-006.

**Example values**

- **FR-035**: The design MUST take example values only from scenarios written as steps.
  The arguments of `when` fill the inputs of that command.
  A list or record shows the example events of one source it reads, and only for fields of the same name.
  That source is the one whose examples give most of its fields, and the first one the read model names when two give as many.
  Showing an event's values as a row is a frontline convention, since a scenario states events and not rows, and the page says so where it does it.
- **FR-036**: An example MUST name the scenario it comes from, and MUST NOT be computed, merged with another event or invented.
  Every value with no example is a grey bar, and the page says once whether the model holds examples.

**Everything**

- **FR-037**: The engine MUST stay free of file and network access, and only the command line reads and writes files.
- **FR-038**: What the engine and `frontline-axi` give today MUST stay the same, with these exceptions, each for the reason given:
  1. `check` gains a line after its first one and the JSON numbers of FR-010, and the home view gains two counts, because "N of M" is asked for.
  2. `help` lists `play`, `design` and `tokens`, because they are new.
  3. `screens -f json` gains fields on parts and screens, and loses none.
  4. An id that a row supplies is no longer reported as typed by a person, and the wireframe says it is keyed, because of FR-032 and contract 1.4; of the recorded wireframes, only the one of `twitter-ui.dsl` changes, in its HomeScreen part.
- **FR-039**: The performance standards in `products/frontline/PERFORMANCE-STANDARDS.md` MUST hold, with rows added for playing the flows and for drawing the design page.
- **FR-040**: The README and frontline's docs MUST describe each capability in the pull request that adds it, through docs-steward in maintain mode.

### Key Entities

- **Flow**: a name, a description, its stops, and how many steps, screens and people it has.
- **Stop**: one place in a flow, as FR-001 lists it.
- **Check**: one thing one of the five checks looked at, whether it passed, and whether it is counted.
- **Theme**: the 29 values used, each with where it came from: the tokens file, the plain theme, or the contrast rule.
- **Front fact**: an annotation in the `front` namespace; this spec adds `cards`, `aside`, `opens` and `session` to `message` and `empty`.

## Success Criteria

- **SC-001**: On the tool library example and `twitter-ui.dsl`, the stops match user story 1 exactly.
- **SC-002**: FR-009 holds on every fixture and on every example model in the repository; `billing.dsl` gives 1 of 5, `billing-front.dsl` 2 of 5 and the tool library example 18 of 23.
- **SC-003**: The recorded reports and wireframes of the five fixtures stay the same byte for byte, except for the one part FR-038 names.
- **SC-004**: With the network off, every screen, state and stop of the tool library's design page can be reached by clicking, from the keyboard too, and an accessibility scan finds no serious problem with the plain theme and with each of the mock's two token files.
- **SC-005**: A set of hostile and broken token files each give the expected message and write nothing, and a model whose names, messages, flow description and examples hold markup is drawn with that markup shown as text.
- **SC-006**: One engine run stays under its budget at 1, 10 and 50 times the largest fixture, with tables from before and after in each pull request.
- **SC-007**: The app's landing page stays under its 200 kB limit, with its size from before and after in each pull request; today it is 183.10 kB, and it does not load the design drawing.
- **SC-008**: Every new view of the command line is valid TOON and says what to run next where that helps.

## Out of Scope

- The app: its Play button, its coverage cells, the level switch, making, importing and editing a tokens file on the page, filtering rows as someone types, and writing front facts back into the model.
- Reading `DESIGN.md`; the brief says it is shown as text, which only the app does.
- The `.front` file beside the model; the new facts are written inline, as `message` and `empty` are today, and the kernel will read them the same way from the file.
- Finding a check for a button whose command was renamed: frontline draws buttons from commands, so such a button cannot exist here.
- Units and currencies, and a way to write a label by hand.
- Writing a tokens file in the standard's own form, which a design tool that reads only that form would need; a follow-up if someone wants to take a file made in the app into such a tool.
- Dark mode, more than one theme in a run, loading fonts, and motion.
- Tokens for success and warning colours, since no screen draws either, and for heading sizes beyond the title and the section heading.
- Rows that change as a flow is played, such as a pickup that leaves the list once it is handed over.
- React or other production code.

## Assumptions

- The first design tool to test against is Figma, whose help page documents importing the standard's form and exporting a collection's modes to JSON, without showing an exported file.
  This is owner question 1 below, and nothing waits for it but the test on a real export.
  The page is [Modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables), read on 2026-12-25.
- The mock's rows are invented; this spec replaces them with examples from the model or grey bars.
- A command a declared service starts is not a person's, as the fix now in review on `fix/frontline-service-actor` has it.

## Clarifications

### Session 2026-12-25

The clarify, checklist, analyze and converge steps are skipped: owner-approved lean run.

- Q1, open, sent to the owner through the team lead: which design tool's export is tested first?
  Assumed until answered: Figma.
- Decided by the owner, 2026-12-25: people can create and import token files in frontline's app, so the format can be written by hand from a starter (FR-019, FR-042 to FR-044); the app's side is not in this spec.
- Agreed with the team lead, 2026-12-25: read the standard's form and the short form, use the mock's 18 names, reach other names by aliases, and name every form that is not read.
- Agreed with the team lead, 2026-12-25: 11 more names, after the owner said of decision 4 "yes. the sky is the limit on what they can do within what's feasible (if it is easy to do)."
- Taken from the mock and the team lead's instructions: the first 18 token names, the plain theme's values, the label convention, and no brand without a tokens file.

Changes to what contract 068 or the mock says:

1. **Rule 11 of the contract**: people also move between screens through `@front.opens` and the navigation, not only through a flow (FR-030).
   Approved by the team lead on 2026-12-25, because the mock shows it and the owner decided that day to build everything the mocks show.
2. **Decision 4 of the contract**: `font.heading-weight` is read too, as in the mock, and a plain number is read as a size in `px` (FR-018, FR-019).
   Open, with the owner beside Q1, since the contract keeps its section 8 for the owner; it is built as written and kept easy to take out, and only the release of the tokens pull request waits for the answer.
3. **The mock's navigation**: the current screen is marked by weight and a bar, not by a tint, because the tint lowers the contrast of a brand's own colours.
   Approved by the team lead on 2026-12-25.

Choices settled by the team lead on 2026-12-25:

4. **Faint brand text** is drawn in black or white and the change is named (FR-025).
5. **A name that is found is not counted** (FR-008): a stale name counts only while it is stale, as in the mock, so writing a missing message does not make the total grow.
