# Implementation Plan: frontline plays a flow and draws the full design

**Branch**: `feat/frontline-engine-design` for the spec and the first pull request, then one branch per pull request | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Status**: Approved by the team lead on 2026-12-25

## Summary

Six pull requests, each useful alone, flow play first.
`frontline()` keeps making one parse, one check and one set of screens per run; the new work is pure functions over its result, called only by who needs them.
The design drawing gets its own entry, `frontline-axi/design`, so the app's landing page never loads it.

## Technical Context

- **Language**: JavaScript ES modules, Node 22 or later and the browser, no new dependency.
- **Storage**: none; `bin/` reads the model and the tokens file and writes the page.
- **Testing**: `node --test`, test first; `npm run measure`; `scripts/bench.js`; Playwright and axe, already at the root, for the design page with the network off.
- **Budgets**: engine run under 5, 30 and 150 ms at 1, 10 and 50 times; CC at most 12, CRAP at most 15, branch coverage at least 80%; the app's `/` route under 200 kB.
- **Checked in scratch before planning**: the counting rule of FR-008 meets FR-009 on the fixtures, the example models and both tool libraries; the row rule of FR-032 finds `likeTweet` on the Timeline, and in the mock's tool library exactly the five row buttons the mock has, with no others; the mock's two token files and the plain theme pass every pair of FR-025, the lowest at 5.89 to 1.

## Constitution and architecture check

| Principle | How it holds |
|---|---|
| Pure library core | `src/` still imports only the kernel; the tokens file reaches it as text, and the existing purity test covers the new files |
| The model is the only source of truth | every drawn thing is a model line, a token, or a convention the spec names; the rest is a gap or a grey bar |
| One implementation | the CLI and the app call the same functions; `bin/` holds no flow, check or theme rule |
| Performance is part of correctness | flows and the design are not on the engine run; the passing checks and row buttons are, as O(1) lookups in loops that exist |
| Verified changes | goldens, bench and route weights in each pull request |

From the owner's architecture guide: `tokens.json` is an external payload, so it enters through one translation (`readTokens`) that validates once and hands on only plain values.
Expected failures are returned as a list, not thrown.
Every text of the model is escaped by one function where the design writes it.
No interface or adapter layer is added, since nothing here has a second implementation.

## Files

```text
products/frontline/
  src/flows.js        # new: flowsOf(r)
  src/coverage.js     # each item also gives what passed
  src/rows.js         # countsOf gains checks and checks_passed; flowRows, checkRows
  src/tokens.js       # new: PLAIN, readTokens(text), writeTokens(values), the contrast rule
  src/examples.js     # new: examplesOf(model)
  src/design.js       # new entry: drawScreen, drawPage, statesOf, human, CSS, readTokens
  src/front.js        # cards, aside, opens, session
  src/screens.js      # row, filters, opens, openedFrom, aside, cards on the parts and screens
  src/report.js       # the new other gaps and the opens sentence of check 5
  src/index.js        # exports flowsOf and the new rows
  bin/cli.mjs         # play, design, tokens, check --all
  package.json        # exports "./design"
  scripts/bench.js    # flows and design page rows
```

## Contracts

### Library

```js
flowsOf(r)
// [{ name, description, line, endLine, steps, screens, people: [name],
//    stops: [{ screen, stated, who: [name], sees: [view], press, records: [event], steps: [name], gaps: [{ text, line }] }] }]

r.coverage[i].passed          // the same shape as entries; stale-front-fact gives found instead, which no count uses

// from 'frontline-axi/design'
readTokens(text)              // { ok, theme, rows: [{ name, kind, value, from }], set, unused, contrast, problems: [{ name, message }] }
writeTokens(values)           // the text of a tokens file in the short form; writeTokens(PLAIN) is the starter
PLAIN                         // the plain theme's 29 values
statesOf(screen)              // [{ id, label }], ids as the app writes them: normal, lag:X, empty:X, reject:CODE
drawScreen(r, { screen, theme, state, press })   // the HTML of one screen, class names as in the mock
drawPage(r, { file, theme })  // the whole page
CSS                           // scoped under .gen--design, so it cannot meet the app's wireframe styles
```

`from` is `file` or `plain`; `contrast` lists the seven pairs, each `{ text, on, contrast, drawn, changed }`, since one text colour can hold on one background and change on another.
A stop's `who` is the actor of the command pressed, else the screen's actors.

### Command line

```text
frontline-axi play <model> [<flow>]
frontline-axi check <model> [--all]
frontline-axi design <model> -o <file.html> [--tokens <tokens.json>]
frontline-axi tokens [<tokens.json>] [-o <tokens.json>]
```

`play` prints `flows{name,stops,screens,people,line}` and `stops{flow,stop,screen,who,sees,press,records,gap}`.
`design` prints what it wrote, the theme, and notes: the group read as the file, the names left plain, the tokens not used, each text colour the contrast rule changed, and that fonts are not loaded.
`tokens <tokens.json>` prints every value, the contrast of the seven pairs, and the same notes.
The home view suggests `play` when the model has a flow, so a model with none prints what it prints today apart from the two counts.

## How each part works

**Stops.**
Each step is looked up once in an index of screens by element, keyed by kind, context and name, because a flow step carries its context.
A stop holds the set of screens it could still be on, and a step joins it when that set and the step's own set share a screen and nothing is pressed yet.
The keys known so far are one set that grows through the flow, so the work is linear in the steps and what they hold.

**Clicking with no script.**
Each screen, state and stop is a section with an id, links go to those ids, and CSS shows only the section that is the target, or the overview when there is none.
It works offline, in a sandboxed frame, and with scripts off, and the back button works.
A flow stop is its own copy of the screen, whose marked button links to the next stop.
Inputs and filters can be typed in but do nothing in the page; the app makes them live.

**Tokens.**
The file is parsed, each of the 29 names is found by walking its path, aliases are followed with the names already seen kept to find loops, and the value is parsed into numbers, a hex colour or a list of checked font names.
The page's styles are written from those parsed values only.
One table holds each name with its kind and plain value, and the reader, the writer, the starter and the `tokens` command all use it.
The starter uses the short form because a person cannot easily write `components`; a tool that reads only the standard's form will not take it, and the docs say so.
A list of fonts without a generic family gets `system-ui, sans-serif` at the end.

**Contrast.**
The seven pairs are computed with the WCAG formula, and each pair has its own CSS property, so text on the canvas can differ from text on the surface when it must.
Black or white always reaches 4.58 to 1 or more on any opaque colour, so the rule always succeeds.
Focus and the next button get a ring of white and near-black together, one of which shows on any colour.

**Layout facts.**
`@front.cards` and `@front.aside` take no value, and `@front.opens` takes one quoted name, so each parser is a line; `@front.session` takes a list of parameter names.
Everything they cause is worked out in `screens.js`, once per screen, from the indexes that exist.

## Pull requests

| # | What lands | Useful alone because | Needs |
|---|---|---|---|
| 1 | Flow play: `flowsOf`, `play` (FR-001 to FR-007) | shows a flow's path, its missing screens and its missing keys | nothing |
| 2 | Passing checks: `passed`, "N of M", `check --all` (FR-008 to FR-010) | shows progress | nothing |
| 3 | The full design in the plain theme: labels, states, navigation and a flow to click through (FR-011 to FR-017, FR-026) | a prototype to click and share | 1 |
| 4 | The brand: reading, checking and writing tokens, the starter, contrast, `--tokens` (FR-018 to FR-025, FR-041 to FR-045) | the prototype in the team's own look | 3 |
| 5 | Layout facts, filters, row buttons, session values and links (FR-027 to FR-034, FR-038 item 4) | screens arranged and joined as meant | 3 |
| 6 | Examples from scenarios (FR-035, FR-036) | real values in place of bars | 3 |

1 and 2 do not depend on each other, so 2 does not wait for the review of 1, and neither do 4, 5 and 6.
Each one carries its README and docs text through docs-steward, bench and route weights from before and after, and a release note in its body; versions are set at merge.
The app's docs page prints `frontline-axi help`, so it changes with pull requests 1, 3 and 4 and needs no edit in the app.

## Order with the other workers

`fix/frontline-service-actor` changes `src/coverage.js` and `src/screens.js` and adds who counts as a person.
Pull request 1 starts after it merges, so stops and passing checks use its rule rather than a second one.
That branch also edits `specs/068-frontline/contract.md`.
Pull request 5 edits rule 11 there, giving the mock and the owner's decision to build all of it as the reason; pull request 4 edits decision 4 once the owner agrees.
Reading the weight and plain numbers is one entry in the table of names and one line in the size reader, so either comes out without touching the rest.
The names and forms of the front annotations move to a data file that spec 079 creates; pull request 5 adds its four entries there, or creates the file in that shape if it comes first.
Nothing in `products/productline/app` is edited here, and its type declarations grow when the app starts using the new functions.

## What pins today's output

- `test/golden/engine/`: unchanged, but for the `twitter-ui.dsl` wireframe in pull request 5.
- `test/golden/cli/`: `home.txt` and `check.txt` change in pull request 2, `help.txt` in 1, 3 and 4, each recorded from the real run.
- `test/readme.test.js` holds the README's command table to `help`, so both change together.
- The smoke step in `publish.yml` runs `check billing.dsl`; the first line of `check` stays as it is, and the new count is a line of its own after it.

## Risks

| Risk | What is done |
|---|---|
| The design page gets large, since each state and stop is a drawn screen | measured in pull request 3 at 1, 10 and 50 times, and the numbers go to the team lead before anything is cut; it is not on the engine run |
| Class names shared with the app's wireframe styles | every rule in `CSS` starts with `.gen--design` |
| No real Figma export at hand | the fixture is Figma's own documented example, pointed at frontline's names, until the owner gives one, and no text claims support for a tool before that; Penpot is free to run, so its export can be checked first |
| The `twitter-ui.dsl` wireframe golden has no update path by design | pull request 5 records that one file again by hand and shows the changed part |

## Complexity Tracking

No deviation from the constitution.
