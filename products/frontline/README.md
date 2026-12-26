# frontline

Draws the screens an eventline event model states as a plain wireframe, and reports what the model leaves unsaid about them.
It is for engineers who have an event model and no designer.

It has a CLI, `frontline-axi`, that reads one `.dsl` file, lists its screens, reports its coverage findings, walks its flows, and writes a wireframe or a full design to click through, each as one self-contained HTML page.
It also has an app at https://bytesbybrandon.github.io/productline/frontline/app/ that runs the same engine on a model as you type and can write the lines that close a gap into that text, and a landing page at https://bytesbybrandon.github.io/productline/frontline/ that shows what the engine finds in one example model.
The docs, at https://bytesbybrandon.github.io/productline/frontline/docs/, take each finding from the report to the line that clears it.
In the productline app, frontline becomes the Screens aspect; the clickable prototype comes in a later slice.

## Fastest way to use it

Tell your agent: use `frontline-axi`.

```bash
npx -y frontline-axi billing.dsl
npx -y frontline-axi check billing.dsl
npx -y frontline-axi draw billing.dsl -o billing.frontline.html
```

In a clone of the productline repository, run `npm install` at the repository root; `node products/frontline/bin/frontline-axi.mjs` is then the same CLI, and the tasks below run from `products/frontline/`.

## The landing page, the app and the docs

The landing page covers five gaps in an example model written for it, [tool-library.dsl](../productline/app/src/examples/frontline/tool-library.dsl), and a gap clears when an answer in the model's text makes the engine stop reporting it.
The app opens that model with the answers given on the landing page in the same browser tab, as a copy.

In the app, start a new model, open or drop a `.dsl` file, or pick an example, and it shows every screen at desktop, tablet and phone size, each screen's states, and what no line of the model covers in red.
Beside the text, a blue mark means that a screen shows the line, and a red mark means that nothing covers it yet.
Models are kept only in the browser that made them, apart from the models of eventline, archline and productline.
The first change to an example makes a copy, and Download saves a model as a `.dsl` file, which is how it moves to another app or browser.
The address keeps the model, the screen size, the open screen and its state, so a link to an example opens the same view anywhere, and a link to a model of your own opens it only in the browser that has it.
The docs page takes the text of the checks and the output of `frontline-axi help` from this package, so a change here changes the page.
All three are one build of the productline app in [products/productline/app/](../productline/app/), so they are FSL-1.1-MIT while the engine here stays MIT.
They call the engine through one file, `src/lib/frontline.ts`, with the eventline-axi the CLI uses, and the app's tests check that the app shows what `frontline-axi` prints.
What the app cannot show yet, because no model states it, is listed in [specs/075-frontline-web/spec.md](../../specs/075-frontline-web/spec.md), and what the landing page and the docs page leave out of their designs is in [specs/076-frontline-landing/spec.md](../../specs/076-frontline-landing/spec.md) and [specs/077-frontline-docs/spec.md](../../specs/077-frontline-docs/spec.md).

## Commands

| Command | What it prints |
| :--- | :--- |
| `frontline-axi` | The `.dsl` files in the current folder, and what to run next. |
| `frontline-axi <model>` | The model's counts: stated and suggested screens, checks and how many pass, coverage findings, other gaps and findings by severity, and what to run next. |
| `frontline-axi screens <model>` | The screens with who uses them, the `@trigger` lines that would make each suggested screen real, and the elements that get no screen. |
| `frontline-axi check <model> [--all]` | How many checks pass, then every coverage finding, other gap and eventline finding, one row each, in the report's order; `--all` adds the checks that pass. |
| `frontline-axi play <model> [<flow>]` | Each flow of the model, or the one named: its stops with the screen, who is there, what they see and press, the events recorded and what the model leaves unsaid. |
| `frontline-axi draw <model> -o <file.html>` | Writes the wireframe page to the file and says what it wrote. |
| `frontline-axi design <model> -o <file.html> [--tokens <tokens.json>]` | Writes the full design to the file and says what it wrote: one page to click through every screen, state and flow, in the look of the tokens file when one is given. |
| `frontline-axi tokens [<tokens.json>] [-o <tokens.json>]` | The names a tokens file can set, with their plain values; with a file, its values, the contrast of its text and what was not used; with `-o`, writes a file to start from and never replaces one. |
| `frontline-axi rules` | The five coverage rules. |
| `frontline-axi help [<command>]` | The commands, or one command's flags. |

Output is TOON by default; `-f json` gives JSON, and `-f text` on `check` prints the plain coverage report.
`--version` prints the version.

```bash
# the screens of a model, and the lines to copy into it
node bin/frontline-axi.mjs screens test/fixtures/billing.dsl

# the coverage report as plain text
node bin/frontline-axi.mjs check test/fixtures/billing.dsl -f text

# the stops of a model's flow
node bin/frontline-axi.mjs play test/fixtures/twitter-ui.dsl

# run the tests
node --test
```

Open a drawn file in any browser: it loads nothing from the network, and every element links to the model line it comes from.

## Exit codes

| Code | When |
| :--- | :--- |
| 0 | The command ran, whatever the coverage findings say. |
| 1 | The model does not parse, `check` found an error that no `@accept` covers, or a tokens file has a problem. |
| 2 | Wrong arguments: an unknown command, flag, format or flow, a missing model, `draw` or `design` without `-o`, or an `-o` that would overwrite the model or the tokens file. |
| 70 | A bug in frontline-axi. |
| 74 | A file cannot be read or written. |

Every error is one `error:` line on stderr, and a wrong argument also gets a `help` list of what to do instead.

## What it draws

- A screen exists only where a `@trigger(type=ui, name=...)` names it, with the commands and read models that trigger names.
- A command becomes a form: its parameters as inputs, a button, one refused state per `reject CODE` and a succeeded state.
- A read model becomes a block of its fields, drawn as one record, rows, or rows with page controls, from its `@query(returns=...)`.
- Loading and not-found states are frontline conventions, drawn with a "convention" tag.
- Every read model with no ui trigger and no `@projection` gets a suggested screen, with the `@trigger` lines that would make it real.
- Commands run by a policy, or by a declared `service` or `worker`, or reached only by an endpoint, cli or agent trigger, get no screen.
- Anything the model leaves unsaid is drawn as a gap and listed, never filled in.

## Playing a flow

A flow line, such as `flow PostATweet "A user posts a tweet and opens it" { postTweet, TweetDetails }`, lists steps in order, and `play` turns them into stops on screens.

- Steps that one screen holds are one stop, up to and including the first command pressed.
- When several screens hold a stop, it stays on the screen the flow is already on, else it takes the first one the model names and the gap names the others.
- The person at a stop is the one whose command is pressed, else everyone the screen has.
- A command records the events of its default branch, or of its last branch when none is the default, and its `always` events.
- A read model after the first stop has a gap when nothing earlier in the flow gives its key, if that key is an `id` or has no type; parameters, fields, recorded events and what a policy passes on all give keys.
- A step with no screen says why: a policy, a service or a worker runs it, its triggers are of another type than ui, it is marked `@projection`, or its name does not lead to one element.

The library exports the same stops as `flowsOf(result)`, which takes what `frontline()` returns.

## The full design

`design` draws the same screens as people would see them, in frontline's plain theme or your own look, on one page that runs no script and loads nothing.

- Every screen has a link for its normal state, each refusal, each empty list and each `@update(async)` read model that has not caught up.
- Each flow can be clicked through: the button to press next is marked, and it opens the next stop.
- A label is the model's name with an ending `Page`, `Screen` or `Id` dropped, split into words and written as a sentence, so `MyLoansPage` reads "My loans".
- A refusal with no message, a list with no empty state and a suggested screen are marked in red; `check` lists every other gap.
- A grey bar stands where a value would be, since the model states none.
- Outside a flow the buttons do nothing, and what is typed in a field goes nowhere.
- A list's key with a type other than `id`, such as `category: text`, is a filter above the list.
- A command is a button on each row of a list on its screen when the parameter that names its boundary is an `id`, or has no type, and is a field of that list.
  When several lists have the field, it goes on the one the command reads with `from`; without exactly one such list it stays a form, and so does a command whose key a record on the screen has, since it acts on that record.
  A command that records an event the list is built from, and reads nothing first with `on` or `from`, also stays a form: it adds a row and does not act on one.
  The row gives that parameter and the command's other `id` parameters it has a field for, and a person types the rest.
- People move between screens through a flow, through `@front.opens` and through the navigation among one person's screens; a link is never guessed from names that match.
- The navigation leaves out a screen that a row on another of the person's screens opens.
  A screen no one is said to use, with rows that open a person's screen, is in that person's navigation.

The library exports `drawPage(result)`, `drawScreen(result, { screen, state })`, `statesOf(screen)` and the styles as `CSS` from `frontline-axi/design`.

## Your own look

`design --tokens` takes a design tokens file, in the W3C design tokens format (2025.10) or in a short form that is easy to write by hand:

```json
{
  "color": { "accent": { "$value": "#0a6349" }, "on-accent": { "$value": "#ffffff" } },
  "font": { "body": { "$value": ["Inter", "sans-serif"] }, "title-size": { "$value": "2rem" } },
  "radius": { "card": { "$value": "12px" } }
}
```

- `frontline-axi tokens` lists the 29 names a file can set: colours, fonts, sizes, spacing, corners, borders and a card's shadow. A name the file leaves out keeps its plain value.
- `frontline-axi tokens -o tokens.json` writes all 29 as a file to change.
- A value can be an alias, such as `{brand.green}`, so tokens with other names can be pointed at frontline's.
- When all of frontline's names sit in one group at the top of the file, that group is read as the file.
- Every problem is reported at once, with the name, what was found and what to write; with any problem, nothing is drawn.
- Text with a contrast under 4.5 to 1 is drawn in black or white, and the output says where.
- Fonts are named and never loaded, so they show only where they are installed.
- Only values frontline has read and written out again reach the page, so a tokens file cannot add a style, a script or an address.

`readTokens(text)` returns `{ ok, theme, problems }` and more, `drawPage` and `drawScreen` take that `theme`, and `writeTokens(values)` writes a file; both are in `frontline-axi/design`.

## The coverage report

The report lists five checks, in this order:

1. A command a person starts that no screen offers.
2. A read model meant for people that no screen shows.
3. A refusal code with no message.
4. A list with no empty state.
5. A screen element that names something the model no longer has.

The [docs](https://bytesbybrandon.github.io/productline/frontline/docs/#checks) show an example of each, the line that clears it, and what it skips.

After them come the other gaps and eventline's own findings for the model.
A finding that an `@accept` covers shows its reason, as `eventline-axi validate` shows it.
`check` counts what the five checks looked at and how much of it passes, such as "18 of 23 checks pass", and what does not pass is exactly the coverage findings.
A name a front annotation uses counts only when the model no longer has it, so writing a message adds a pass and not a check; `--all` lists the names the model has as not counted.
The five checks are also rules of the `front` extension, so `check(model, { extensions: [FRONT] })` reports them.

## The front annotations

frontline owns the `front` namespace, defined with `@productline/kernel`.

| Annotation | On | Example |
| :--- | :--- | :--- |
| `@front.message(CODE="text", ...)` | a command | `@front.message(AMOUNT_INVALID="Enter an amount above zero")` |
| `@front.empty("text")` | a read model | `@front.empty("No tweets yet")` |
| `@front.cards`: the list is cards and not a table | a read model that returns a list or page | `@front.cards` |
| `@front.aside`: the part goes in a side column | a command or read model | `@front.aside` |
| `@front.opens("Screen")`: each row opens that screen, which links back | a read model that returns a list or page | `@front.opens("ToolPage")` |
| `@front.session(parameter, ...)`: the signed-in person gives these, so nobody types them | a command or read model | `@front.session(accountId)` |

A message clears check 3 for its code, and empty-state text clears check 4.
Check 5 also reports a screen in `@front.opens` that no ui trigger names, and a parameter in `@front.session` that the element does not have.
`@front.cards` or `@front.opens` on a read model that is no list or page, and a row that lacks the key of the screen it opens, are listed with the other gaps.
A command with `@front.aside` is a form in the side column, also where it could be a button on each row.
When a row also has a field with the name of a `@front.session` parameter, the signed-in person's value is the one used, not the row's.
The same annotations are data in `frontline-axi/annotations`, for an editor to offer.
A value of another form is reported as a `front` finding and draws nothing.
The `.front` sidecar file beside the model, the documented home of these facts, comes in a later slice.

## For contributors

- The engine in `src/` is pure: it takes eventline's `parse` and `check` as arguments and touches no file, so the productline app can share it; only `bin/` reads and writes files.
- `npm test` here runs the tests; `npm run measure` holds every function to its tier's CC and CRAP limits.
- The owner's build contract is [specs/068-frontline/contract.md](../../specs/068-frontline/contract.md), with its worked examples in [specs/068-frontline/examples/](../../specs/068-frontline/examples/).
- The CLI's spec is [specs/073-frontline-axi/spec.md](../../specs/073-frontline-axi/spec.md), and the live page's is [specs/075-frontline-web/spec.md](../../specs/075-frontline-web/spec.md).

## License

MIT. See [LICENSE](./LICENSE).
