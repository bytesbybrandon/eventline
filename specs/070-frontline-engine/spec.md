# Feature Specification: frontline engine and CLI, the first end-to-end slice

**Feature Directory**: `specs/070-frontline-engine`

**Created**: 2026-12-25

**Status**: Draft

**Input**: The owner's locked build contract, `specs/068-frontline/contract.md` (committed by this feature), section 7: "model in, InvoicesPage wireframe out, the coverage report in 1.5, and the `billing-front.dsl` message demo", as a CLI that writes a static HTML wireframe and prints the coverage report.
The contract is the acceptance source; where this spec and the contract differ, the contract wins and this spec is wrong.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the screens a model states (Priority: P1)

An engineer with an event model and no designer runs `frontline billing.dsl` and opens the HTML file it writes.
They see InvoicesPage as contract section 1.5 draws it, the two suggested screens beside it, and the commands that get no screen, each element showing the model line it came from.

**Why this priority**: the wireframe is the first thing frontline produces and the thing the owner watches in the live demo.

**Independent Test**: Run the CLI on `billing.dsl` and compare the HTML's screens, parts, inputs, buttons, states, gaps and line citations with contract 1.5 and `examples/wireframes-c-billing.png`, the contract text winning where the picture differs (see Clarifications).

**Acceptance Scenarios**:

1. **Given** `billing.dsl`, **When** frontline runs, **Then** the wireframe holds exactly one stated screen, InvoicesPage (actor Customer), with part "Open button · POST /invoices", inputs `accountId` (id) and `amount` (number), button `openInvoice`, the refused state `AMOUNT_INVALID` with reason "the amount is not positive" and a "no message written" gap, a succeeded state flagged "nothing shown: no @returns, no read model here", and the gap "accountId typed by the person: nothing on screen supplies it".
2. **Given** `billing.dsl`, **When** frontline runs, **Then** it shows suggested screens InvoiceStatusScreen (actor Admin; InvoiceStatus with field state (text); refundInvoice tagged planned, keyed by invoiceId, input amount (number), refused `ALREADY_REFUNDED` with its reason and "no message written") and OverdueInvoicesScreen (OverdueInvoices with invoiceId (id), daysLate (number)), each block flagged "one, list or page not stated" and carrying a loading state (convention), OverdueInvoicesScreen also flagged "who reads it not stated" and "also read by a timer policy", and each showing the `@trigger` lines that would make it real: `@trigger(type=ui, name="InvoiceStatusScreen", part="InvoiceStatus")` and `@trigger(type=ui, name="InvoiceStatusScreen", part="refundInvoice")` for InvoiceStatusScreen, `@trigger(type=ui, name="OverdueInvoicesScreen", part="OverdueInvoices")` for OverdueInvoicesScreen, in the form of contract 1.3.
3. **Given** `billing.dsl`, **When** frontline runs, **Then** a "No screen" box lists sendReminder (reminder-sender, every 1 hours, :33-35) and sendInvoiceEmail (mailer, :43-44), with the gap "no flow: the prototype has no path".
4. **Given** any element in the wireframe, **When** the engineer clicks its line citation, **Then** the page scrolls to that line of the model, which the file embeds as numbered source.
5. **Given** `openInvoice(accountId, amount)`, which has a ui trigger, **When** suggestions are made, **Then** it does not appear on OverdueInvoicesScreen, even though OverdueInvoices is keyed by accountId.

---

### User Story 2 - Read the coverage report (Priority: P1)

The engineer reads the five-item coverage report frontline prints, in the order contract 1.5 gives, each item citing its model line, and sees the same report in the HTML file.

**Why this priority**: coverage is what sets frontline apart (contract section 5, decided).

**Independent Test**: Run the CLI on `billing.dsl` and compare its printed report with contract 1.5 item for item.

**Acceptance Scenarios**:

1. **Given** `billing.dsl`, **When** frontline runs, **Then** it prints the five items of contract 1.5 in order: refundInvoice (Admin, planned) :24; cannot tell for InvoiceStatus :29 and OverdueInvoices :31, OverdueInvoices also read by a timer policy :34; `AMOUNT_INVALID` on InvoicesPage :21, with `ALREADY_REFUNDED` :26 reported under item 1; nothing to check, since no read model says returns=list or page; none.
2. **Given** `billing.dsl`, **When** frontline runs, **Then** it also prints the other gaps of contract 1.5 (accountId typed in by the person :19, Admin has no screen :10, the model has no flow) and eventline's own findings from `check`.

---

### User Story 3 - Write a refusal message and see it clear (Priority: P1)

The engineer adds `@front.message(AMOUNT_INVALID="Enter an amount above zero")` to `openInvoice` and runs frontline again.
Coverage item 3 is gone and the InvoicesPage error state shows the message.
They then rename the code in the model, and frontline reports the stale message and the new code with no message.

**Why this priority**: it is steps 4 and 5 of the contract's live demo (section 7, demo 6.2 steps 2 to 4).

**Independent Test**: Run the CLI on `billing-front.dsl`, then on a copy with `reject AMOUNT_INVALID` on line 22 changed to `reject AMOUNT_NOT_POSITIVE`.

**Acceptance Scenarios**:

1. **Given** `billing-front.dsl`, **When** frontline runs, **Then** the wireframe is the `billing.dsl` wireframe with the message added, coverage item 3 lists no code on InvoicesPage (only the `ALREADY_REFUNDED` note remains), the refused `AMOUNT_INVALID` state shows "Enter an amount above zero" with "message :21, code :22", and eventline reports no `unchecked-namespace` finding.
2. **Given** the renamed copy, **When** frontline runs, **Then** item 5 reports that the message on openInvoice names `AMOUNT_INVALID`, which the model no longer has (:21), and item 3 reports `AMOUNT_NOT_POSITIVE` on InvoicesPage with no message (:22).

---

### User Story 4 - Run it on a UI-heavy model (Priority: P2)

The engineer runs frontline on `twitter-ui.dsl` as a verification run: the stated screens are the ones the model names, `likeTweet` is on both of its screens, the Timeline is drawn as a page with its states, and coverage check 4 reports the Timeline page with no empty-state text.
Every other element and gap of contract 1.4 is accepted in a later slice.

**Why this priority**: the team lead asked for a twitter-ui run and screenshot as verification, and the drawing rules of 1.1 are the same code; full acceptance of 1.4 belongs to a later slice (see Clarifications).

**Independent Test**: Run the CLI on `twitter-ui.dsl` and check the screen list against `eventline-axi triggers twitter-ui.dsl` and check 4's item.

**Acceptance Scenarios**:

1. **Given** `twitter-ui.dsl`, **When** frontline runs, **Then** its stated screens are exactly the distinct ui trigger names `eventline-axi triggers` prints, `likeTweet` is drawn on both HomeScreen and TweetScreen, and UserTimeline is drawn as a page of rows with next and previous controls, a loading state (convention), an empty state and a "not caught up yet" state.
2. **Given** `twitter-ui.dsl`, **When** frontline runs, **Then** coverage item 4 reports UserTimeline on HomeScreen with no empty-state text.

---

### Edge Cases

- A model that does not parse: the CLI prints eventline's parse error with its line and exits 1, writing no file.
- A model file that cannot be read: the CLI names the file and the system error and exits 74, as archline's CLI does.
- A `@front.message` or `@front.empty` whose value does not have the syntax of FR-003: one `front` finding naming the annotation and its line, never a thrown error, and nothing drawn from it.
- A `@front.message` on a command that is later deleted: the inline annotation goes with it, so check 5 can only fire on a code the command no longer rejects.
- A read model with `@projection`: no suggested screen and not counted by check 2.
- A command whose only triggers are endpoint, cli or agent, or that a worker or policy runs: no screen, stated or suggested, listed in the "No screen" box (FR-004).
- A model with no ui trigger at all (twitter-pure): no stated screen; every screen is suggested.
- A model with gaps or coverage findings: the CLI still exits 0, because the gaps are the report, not a failure.

## Clarifications

### Session 2026-12-25

- Q: Is `twitter-ui.dsl` an acceptance target of this slice? → A: No, a verification run: User Story 4 only (stated screens equal `eventline-axi triggers`, likeTweet on both screens, the Timeline page and its states, check 4); the screens and gaps of contract 1.4 are accepted in a later slice.
- Q: Is wireframe D a crop of the full output? → A: Yes: frontline on `billing-front.dsl` draws everything it draws for `billing.dsl`, with the message on the `AMOUNT_INVALID` state and coverage item 3 cleared.
- Q: Which wording is the printed report text? → A: Contract 1.5's, including the `ALREADY_REFUNDED` and timer-policy clauses, pinned by a golden test.
- Q: Is the `.front` sidecar in this slice? → A: No. Contract decision 2 still holds: the sidecar is the documented home of `front` facts, and it comes in a later slice; this slice's demo uses the inline form, which contract 2.3 says is read the same way.
- Q: Which ruling decides that endpoint, cli, agent and worker elements get no suggested screen? → A: Not an owner change: the owner's brief says "Commands and read models reached only by an endpoint, CLI, agent or worker get no screen", and contract 1.1 rule 12 agrees; FR-004 states rule 1.2 with that condition.
- Q: Where the contract's text and its wireframe pictures differ, which wins? → A: The text, as with the report wording: the pictures are illustrations. Loading (convention) goes on every read model block per 1.1, including billing's field lists, and not-found only on `returns=one` blocks.
- Q: Where do the contract's worked-example files live? → A: The whole folder the contract calls "this folder" (the four models, the three `*.parse.json` files, `wireframes.html` and the PNGs) is committed verbatim under `specs/068-frontline/examples/`; the contract text stays verbatim, and its "in this folder" references mean that folder.
- Q: How is a suggested screen labelled? → A: The owner's decision of 2026-12-25: suggested screens stay one per read model (contract decision 1), and each is labelled with who uses it, the actors who start the commands placed on it ("used by: Admin"), or "who reads it not stated" when there are none, in the wireframe's screen title and in the report's first line.
- Q: Are the CLI form, the exit codes, the measure gate and the CI wiring decided as drafted? → A: Yes: `frontline <model.dsl> [--out file.html]`, writing `<model basename>.frontline.html` in the current directory when `--out` is not given, exit 0 whenever the model parses (gaps included), exit 1 for a model that does not parse and 74 for a file that cannot be read, `--max-crap tier`, a frontline measure step in `ci.yml` and `products/frontline` in the disclosure-guard packages list.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: frontline MUST live in `products/frontline/` (MIT, private), with `src/` and `bin/frontline.mjs`, laid out as `products/archline` is: a `package.json` with a `measure` field and tiers, `node --test` tests, and both dependencies pinned to the npm tarballs archline pins (`eventline-axi` 1.29.0, `@productline/kernel` 0.1.2).
- **FR-002**: The engine MUST take `parse` and `check` as injected dependencies and MUST NOT touch the file system; only `bin/` reads and writes files.
- **FR-003**: The engine MUST define the `front` namespace with `kernel.defineExtension`, with its five coverage checks as rules of that extension and two annotations:
  `@front.message(CODE="text", CODE2="text2")` on commands, one or more `CODE="text"` pairs separated by commas, CODE being a refusal code (capital letters, digits and `_`) and the text a double-quoted string with `\"` for a quote;
  `@front.empty("text")` on read models, one double-quoted string, the empty-state text.
  A malformed value MUST give a `front` finding through the parser's `ctx.report` and no fact; the annotation parsers MUST NOT throw.
- **FR-003a**: The engine MUST read `@front` annotations only through the kernel path `check()` uses (`createRegistry`, `runCarrier`, `buildOverlay`) with the same extension definition, never a second parser, so the wireframe and the checks see one overlay.
- **FR-004**: The engine MUST compute stated screens from the `triggers[]` of commands and read models (rules 1 to 13 of contract 1.1), and suggested screens by contract 1.2 in full, for elements with no ui trigger:
  every read model not marked `@projection` gets a suggested screen `<ReadModel>Screen`;
  a command started by an actor (not run by a worker or policy) goes on the suggested screen of every read model whose key names are all among its parameters, matched by exact name, and its other parameters become inputs;
  such a command that matches no read model gets its own form screen `<Command>Screen`;
  every suggestion shows the exact `@trigger` lines, one per element, in the form of contract 1.3, that would make it real.
  Commands and read models reached only by an endpoint, cli or agent trigger, or run by a worker or policy, get no screen, stated or suggested (contract 1.1 rule 12, and the owner's brief: "Commands and read models reached only by an endpoint, CLI, agent or worker get no screen").
- **FR-005**: The engine MUST draw a read model with no `@query` as a plain field list flagged "one, list or page not stated"; it MUST draw a loading state, tagged convention, on every read model block, field lists included, and a not-found state, tagged convention, only on `returns=one` blocks (contract 1.1, decision 7).
- **FR-006**: The coverage report MUST hold the five checks of contract 1.5 in that order, in contract 1.5's wording, each item citing `file:line` with the model file's basename only, with "none" or "nothing to check" when it finds nothing.
  Checks 1 and 3 count stated screens only: a command offered only on a suggested screen is reported by check 1, and its refusal codes are noted under check 1, not check 3.
- **FR-006a**: Check 2 MUST report a read model with no ui trigger as follows: with `@projection`, nothing (not meant for people); with `@query` and no `@projection`, "meant for people and no screen shows it"; with neither, "cannot tell", naming what is missing (a trigger, `@query` or `@projection`), and adding when a policy reads it ("also read by a timer policy" for a scheduled one).
- **FR-007**: The CLI MUST print the coverage report, the other gaps and eventline's findings from `check(model, { extensions: [front] })`, excluding the `front` namespace's findings so each coverage item prints once, and write one self-contained HTML file holding the wireframe, the report and the numbered model source.
  The file MUST load nothing external: no external script, style, font, image or iframe, and every link points into its own source section (`#L<n>`); a test MUST assert the output holds no `http://` or `https://` URL and no `src`, `href` or `url()` that is not a `#` fragment.
- **FR-008**: Given the same model text, the CLI MUST write byte-identical HTML and print identical text.
- **FR-009**: The root workspace (already `products/*`) and `package-lock.json` MUST include frontline, and CI MUST run frontline's tests (through the root `npm test`) and `npm run measure` in `products/frontline`, which MUST pass at each function's tier limit with no allow list, and the disclosure-guard job's `packages` list in `ci.yml` MUST include `products/frontline`.
- **FR-010**: The contract MUST be committed as `specs/068-frontline/contract.md`, unchanged except for the owner's note that the productline brief supersedes its section 3 and decisions 8 and 9, its worked-example folder under `specs/068-frontline/examples/`, unchanged, and the four models as frontline test fixtures, unchanged.
- **FR-011**: This feature MUST NOT change `products/eventline/`, `products/archline/`, `pages.json`, `scripts/build-pages.js`, `pages/index.html` or the Pages workflow.

### Key Entities

- **Screen**: a name, stated (from a ui trigger) or suggested (from the rule in 1.2), the actors who see it, and its parts.
- **Part**: a command form (inputs, button, refusal and success states) or a read model block (fields, one, list or page, states), each with its model lines.
- **Gap**: something the model leaves unsaid, drawn in the gap style with its line and listed, never filled in.
- **Coverage item**: one of the five checks, its findings with lines, or its "none" text.
- **front fact**: a refusal message or empty-state text, keyed by element in the `front` overlay.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On `billing.dsl`, the printed report matches contract 1.5 item for item, pinned by a golden test.
- **SC-002**: On `billing.dsl` and `billing-front.dsl`, every element of contract 1.5 and 1.6 appears in the HTML with its line, pinned by tests; as manual evidence in the pull request, a Chromium screenshot of each sits beside the contract's PNGs.
- **SC-003**: Manual evidence in the pull request: the contract's section 7 demo, steps 1 to 5, run with the CLI, with each step's printed output; the steps' outcomes are also pinned by the tests of SC-001 and SC-002 and of User Story 3.
- **SC-004**: `npm test` from the root and `npm run measure` in `products/frontline` pass locally and in CI.
- **SC-005**: frontline's stated screen names equal the distinct ui trigger names `eventline-axi triggers` prints, on all four fixtures, pinned by a test.

## Assumptions

- The `.front` sidecar (contract 2.3, decision 2) is not in this slice; it comes in a later slice with the layout choices, and the inline form read here is read the same way.
- The flows, the prototype and token import are later slices; frontline has no app, site or docs site of its own, because the productline brief (specs/069-productline/brief.md) makes its engine the Screens aspect of the productline app, superseding contract section 3 and decisions 8 and 9.
- Every element of the wireframe is plain grey, as `wireframes.html` draws it; no visual identity.
- `specs/constitution.md` is eventline's; frontline keeps its first three principles by analogy (pure engine, draws only what the model states, one engine for the CLI and the productline app) and needs no constitution change.
