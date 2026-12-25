# eventline-axi

Agent-ergonomic CLI for the System Design DSL (`eventline`).

Reads `.dsl` files and exposes actors, commands, read models, boundaries, policies, and events as structured TOON output optimized for LLM agents.
It also derives Event Modeling and system diagrams from a model.

## Install

```bash
npm install
```

## Usage

```bash
# Home view (overview)
npx eventline-axi examples/twitter-pure.dsl

# Parse structure (a tags{event,tags} table after boundaries when any event has @tags)
npx eventline-axi parse examples/twitter-pure.dsl

# List entities; a name two contexts define prints as Context.Name, such as Navigation.ShortUrls (-f json keeps the name as written)
npx eventline-axi actors <file>      # actors, then services: kind,name,auth,tier,mfa,scope,team,component,attributes; then workers{name,attributes,notes} when declared
npx eventline-axi commands <file>
npx eventline-axi events <file>      # declared events say "not used" or "not recorded"; a tags column when any event has @tags
npx eventline-axi readmodels <file>   # `views` still works
npx eventline-axi boundaries <file>
npx eventline-axi policies <file>    # a named policy shows its name in the name column
npx eventline-axi contexts <file>    # one row per context: name,role,description,commands,readmodels,events,uses,usedBy

# Trace dependencies (an entity is a command, read model, boundary, event, or a named policy's name)
# Context.Name picks one of several elements of one name, such as Navigation.ShortUrls; a bare name that
# several contexts define is an error listing each, and labels name a repeated element as command:Navigation.navigateTo
# Its context follows its kind: where it is defined, or for an event where it is first recorded; blank with no contexts
npx eventline-axi deps <file> <entity>

# Validate against checklist (core), or the Event Modeling guidelines, or the stricter set
npx eventline-axi validate <file>
npx eventline-axi validate <file> --profile eventmodeling
npx eventline-axi validate <file> --profile slicerm

# validate exits 1 when a finding is an unaccepted error and 0 otherwise, the same in every format (toon, text and json)

# Several profiles, applied in order, later ones winning; an extension's profile is namespace:name
npx eventline-axi validate <file> --profile eventmodeling --profile arch:design --extension ./extensions/arch.js

# Every rule, with its namespace and tier, why and how to fix it; --extension adds an extension's rules
npx eventline-axi rules
npx eventline-axi rules --extension ./extensions/arch.js

# What screens, endpoints and other triggers people and systems use
npx eventline-axi triggers <file>

# The scenarios written under commands and read models
npx eventline-axi scenarios <file>

# Derive diagrams (eventmodel | context | contextmap | flow)
npx eventline-axi diagram eventmodel <file> -o board.svg
npx eventline-axi diagram context <file> -f mermaid
npx eventline-axi diagram eventmodel <file> --context Stock -o stock.svg   # one context; see "One context at a time"

# Every diagram, as svg + mermaid + dot, into a folder
npx eventline-axi diagrams <file> -o diagrams
npx eventline-axi diagrams <file> --context Stock   # into diagrams/Stock/ unless -o names a folder

# Lay a model out again (two-space indentation, one blank line at most); see "Formatting a model"
npx eventline-axi format <file|folder>
npx eventline-axi format <file|folder> --write
npx eventline-axi format <file|folder> --check
```

## Formatting a model

`format` changes only the layout of a model: the indentation at the start of each line, trailing whitespace, blank lines and the final line break.
It never moves a line break or the spacing inside a line, and it keeps comments, strings, extension blocks, scenario bodies and annotation arguments that span lines exactly as written.
The layout it produces is in [LANGUAGE.md](./docs/LANGUAGE.md#layout).

- With no flag it prints the formatted model and writes nothing.
  For a folder it prints every `.dsl` file in name order, each after a `// <file name>` line, with one blank line between them.
- `--write` rewrites each file that changes and prints its name.
- `--check` writes nothing, prints the name of each file that is not formatted and exits 1 when there is one, so CI can run it.

Every form exits 0 on success.
A file that does not parse, or a folder whose files do not parse together, is reported on stderr with its file and line, nothing is written, and the exit code is 1.
Only `.dsl` files are formatted; sidecars and extension modules are never read.

## What a command returns

When some command in the model declares `@returns(...)` or `@position`, `commands` and `triggers` add a `returns` column, such as `Match | swiped-right + position`.
When some read model declares `@awaits(...)`, `triggers` adds a last `awaits` column, which lists the awaited commands on that read model's rows.
It is blank for read models and for commands with no response, and absent when no command declares one, so other models list as before.

## What a write does during a split

When some boundary states [`@split(refuse)` or `@split(accept)`](docs/LANGUAGE.md#split-choice), `boundaries` adds a `split` column after `params`.
When some command with no boundary states it, `commands` adds a last `split` column, after `returns` when that column is shown.
Each is blank on rows that state nothing, and absent when nothing states `@split`, so other models list as before.

## A model in several files

Every command that takes a file also takes a folder.
A folder model is every `.dsl` file directly in it, read as one model: references resolve across files, so you can split a model whenever it grows and move statements between files without rewriting anything.
There is no `include`, subfolders and dot files are ignored, and findings and parse errors name the file and the line inside it.

```bash
npx eventline-axi validate model/ --profile eventmodeling
```

## Extensions and sidecars

Every command that takes a model also takes `--extension <module>`, as often as you need.
The module is resolved with Node's resolution from the current directory, so it can be a path such as `./extensions/arch.js` or an installed package name, and it must export a `defineExtension(...)` result from `@productline/kernel`, directly or as its default export.

```bash
npx eventline-axi validate shop/ --extension ./extensions/arch.js --extension @productline/kernel/example
```

A command stops with exit code 1 and a message on stderr when a module cannot be loaded:

- `error: Cannot load extension ./extensions/arch.js: module not found`
- `error: Cannot load extension ./extensions/arch.js: <the error the module threw>`
- `error: ./extensions/arch.js does not export an extension definition`
- the kernel's own message when the set cannot load, such as a missing requirement or an eventline version out of range.

Without `--extension`, no extension is loaded and every command behaves as before.
Only `validate` reports what an extension finds; the other commands load the extensions and print as without them, except that `diagram`, `diagrams` and `rules` read their profiles and `rules` lists their rules.

## Profiles, namespaces and tiers

A profile belongs to a namespace and is written `namespace:name`, such as `eventline:slicerm` or `arch:design`; a bare name means `eventline`.
`--profile` can be given more than once on `validate`, `diagram` and `diagrams`, and the profiles apply in order, later ones winning.
An unknown profile stops the command with `error: Unknown profile "arch:desgin". Loaded profiles: eventline:core, eventline:workshop, eventline:eventmodeling, eventline:slicerm, ...`, listing every loaded profile.

Every rule has a namespace, `eventline` for eventline's own, and a tier: `core` for eventline's rules, `extension` for an extension's, and `invariant` for errors that mean the model cannot be read.
A loaded extension's rules run with `validate`, and its findings print as `namespace.rule`, such as `arch.unit-mixed-profile`; eventline's print as before.
An extension rule that fails is one `error` finding, `kernel.rule-failed`, naming the rule and why, and every other rule still runs.

`@accept(rule="many-events", reason="...")` and `@accept(rule="eventline.many-events", reason="...")` are the same, and `@accept(rule="arch.x", reason="...")` names an extension's rule.
An `@accept` for a namespace that is not loaded is not invalid: `unchecked-namespace` counts it, as in `not checked: arch (1 accept)`.
Nothing accepts an invariant or a `kernel` rule.

The `slicerm` field that `rules --format json` gives three rules repeats the `eventline:slicerm` profile's severity map, and is deprecated in favour of the profile.

A sidecar holds one namespace's text for a model, in a file named after the namespace, so another team edits its own file instead of the model's:

- for `shop.dsl`, the sidecar of `arch` is `shop.arch` beside it: the model's file name with its last extension replaced by the namespace, or with `.arch` added when the file has no extension;
- for a folder model, every `*.arch` file directly in the folder, in name order, with the rules of `*.dsl` files: no dot files, no subfolders;
- a model file is never its own sidecar, and a namespace called `dsl` has no sidecars, since `*.dsl` files are the model.

Only the namespaces of loaded extensions are read, and every other file is ignored.
Each sidecar goes to its extension's sidecar parser, after the namespace's inline annotations and extension blocks, and its facts join the same overlay.
`\r\n` becomes `\n` and trailing blank lines are dropped, as in a folder model's files.

```
shop/
  orders.dsl
  payments.dsl
  ops.arch        // read when the arch extension is loaded
  notes.txt       // ignored
```

Every finding from `validate` on a file or folder model has `source: { file, line, endLine }` in that file's own numbering, for `.dsl` files and sidecars alike, and `source: null` when the finding has no line.
`line`, `endLine` and `subject` keep their values, so `source` is the field to use for files.
A finding in a sidecar has `line`, `endLine` and `subject` set to `null`, since a sidecar is not part of the joined model text.
The text output prints `file:line` from `source` whenever the model was read from more than one file, sidecars counted.

## Derived diagrams

The notation is enough to draw the system.
`eventline-axi` reads a model and derives the diagrams, so they never drift from the file.

```bash
npx eventline-axi diagram eventmodel examples/twitter-pure.dsl -o board.svg
npx eventline-axi diagrams examples/twitter-pure.dsl -o diagrams
```

| Diagram | Shows | Comes from |
| :--- | :--- | :--- |
| `eventmodel` | The Event Modeling board: an actor row (with processors), a command and read model row, and an event row, with consistency boundaries bracketed | commands, events, read models, policies, `in Boundary(key)` |
| `context` | The system, who uses it, and what it depends on | `actor`, `system { external }`, commands per actor |
| `contextmap` | Contexts as boxes and the events that cross between them; dashed means the sender does not publish the event | `context` blocks, `publishes` |
| `flow` | Each flow as a row: its steps in order with their contexts, and an arrow labelled with the events or policies that connect two steps; no arrow where nothing does | `flow` blocks |

Each diagram is available as `svg`, `mermaid` or `dot` (`-f`), and `-t dark` gives a dark theme.
`-p, --profile <name>` draws the board under a rule set, `core` by default, as `validate` takes it, and can be given more than once.

`--links` makes the diagrams navigable: each box that leads somewhere links to the same thing in another diagram, as `<diagram>.<ext>#<box>` beside the file.
`diagrams <file> --links` writes the whole set so the links resolve, and `--link-base` puts a prefix in front of every link, such as a site path.
SVG boxes carry an arrow badge per target, Mermaid gets `click` lines and DOT gets `URL` attributes (those two link once).
The links come from the model; `@link` on a command, read model, policy or boundary overrides them (see the language reference).
Links in an SVG work when it is opened directly or inlined in a page, not inside an `<img>` tag.

Order on the board comes from causality, because a model has no clock.
A command sits after the commands whose events or read models it reads.
A read model sits right of the events that feed it, and a processor right of the read model it reads, or of the timer that starts it.
A read model that no recorded event feeds sits just before the first command that reads it.
When a policy starts on one of its events, that event's box sits just before the read model, with an arrow into it.
When a policy starts on an event with no read model, the board draws the event's arrow straight into the processor.
A box used before or after its place is drawn again there as a repeat marked `↻`, so no arrow runs back in time.
A profile list that includes `eventline:eventmodeling`, directly or through another profile, such as `--profile eventmodeling`, `slicerm` or `workshop`, draws an implied to-do read model between them instead, as Event Modeling does.

The diagrams only draw what the model says.
Facts nobody emits show as a note under the command.
A command a policy calls but nobody declared is drawn dashed and marked "not modeled".
The flow diagram needs a `flow` block; `diagrams` skips it, as it skips the context map, when the model has none.
With `--links`, each flow step opens its box on the board, and a board box that is a step opens the first flow row that holds it.
`parse` lists flows last, as `flows{name,steps,description}` with the steps joined by ` → `, and `parse -f json` gives each step its `kind` and `context`.

## One context at a time

A large model's board is too wide to read whole, so `--context <name>` draws one context of it.

```bash
npx eventline-axi contexts shop.dsl
npx eventline-axi diagram eventmodel shop.dsl --context Stock -o stock.svg
npx eventline-axi diagrams shop.dsl --context Stock
```

`contexts` lists one row per context, in the order the model first writes each: its `role` and `description`, how many commands, read models and events it holds, the contexts it `uses` events from, and the contexts `usedBy` it.
A context written in several blocks is one row, with the first block's description, the first role other than `core`, and every block's statements.
Statements outside any context make a last row, `(outside any context)`.
An event belongs to the context that first records it, or, while nothing records it, to the one that declares it.
With no contexts `contexts` prints no rows, `[]` with `-f json`, and a hint on stderr.

With `--context`, the board draws that context's commands, read models, policies and workers, and only what they reference from elsewhere.
An event another context records is drawn dashed with `recorded in Catalog` under it, and a read model or command of another context with `in Catalog`, or `outside any context`.
None of them is drawn as assumed, not declared or not modeled, because the model states them; the legend names them `stated in another context`.
The title names the context, as `Shop · event model · Stock`.
The context map keeps the context and the contexts an arrow joins to it, the system context keeps the actors, services and outside systems that issue its commands, and the flow diagram keeps the flows with a step in it.
`diagrams --context Stock` writes into `diagrams/Stock/` unless `-o` names a folder, and skips a diagram with nothing to draw.
A name the model lacks is an error that suggests the nearest one and lists the contexts, as `error: Stok is not a context of this model; did you mean Stock? Its contexts are Catalog, Stock`, and names match exactly.
`--context` does not work with `--links` yet.

A model of two contexts or more and more than 60 named elements is large.
Its home view lists the contexts after the counts, with a hint to draw one, and `diagram eventmodel` or `diagrams` without `--context` prints `note: this model has 20 contexts; --context <name> draws one` on stderr and still draws the whole model.

## Use as a library

```js
import { parse, check, render, linkMap, flowPaths, contexts, ParseError, KINDS } from 'eventline-axi';

const model = parse(text);              // throws ParseError with .line on bad input
const issues = check(model);            // same rules as `validate`; check(model, { profile: 'eventmodeling' }) adds the guidelines
check(model, { profiles: ['eventmodeling', 'arch:design'], extensions: [arch] }); // later profiles win; profile and profiles together throw
const svg = render(model, 'contextmap'); // kinds: KINDS; formats: svg (default), mermaid, dot
const linked = render(model, 'context', 'svg', 'dark', { links: true }); // linkBase, href(target) tune the addresses
const map = linkMap(model); // { diagram: { boxId: [{ diagram, node, label, url }] } }
const lit = flowPaths(model); // { flowName: [board box ids] }: each flow's steps and what connects them, as the playground highlights them
const one = render(model, 'eventmodel', 'svg', 'light', { context: 'Stock' }); // one context, as --context draws it
const rows = contexts(model); // the rows `contexts` prints; contextOf(model, name) and contextTies(model) answer the parts
```

Each finding from `check` has `severity`, `rule`, `category`, `profile`, `message`, `line`, `endLine`, `subject` (the command, read model, policy or boundary it is about, with its own `line` and `endLine`), `slice` (its `@slice` name), `docs`, `namespace` and `tier`.
An extension rule's finding has the same fields but `docs`; `{ namespace, rule }` names a rule uniquely.
`render(model, 'eventmodel', format, theme, { profiles, extensions })` draws the board under a profile list, as `check` takes it.
A tool can show a finding next to the right slice without mapping lines itself.
The rules and profiles are in [RULES.md](./docs/RULES.md).

These are pure functions with no I/O, no Node built-ins and no dependencies, so they bundle for a browser.

Loading a file or folder model reads files, so it has its own Node-only entry:

```js
const { load } = require('eventline-axi/node');
const { check } = require('eventline-axi');

const { model, text, files, locate, overlays, sources } = load('shop/', { extensions: [arch] });
const issues = check(model, { extensions: [arch] }); // includes the sidecars' findings
sources.locate('model', 12, 15);  // { file, line, endLine } for lines of the joined model text
sources.locate('ops.arch', 4);    // the same for a sidecar's own lines
```

`overlays` holds one overlay per loaded namespace, from inline annotations, extension blocks and sidecars.
`load()` throws the parse error naming the file, or the kernel's `KernelError` when the extensions cannot load, and returns no findings: `check(model, { extensions })` on the model it returned reports them.
`check()` reads sidecars only for a model `load()` returned, and only for the namespaces `load()` was given.
A model from `parse()` has no files, so `check()` on it reads no sidecar and names no file, and the same text can check differently from the same model loaded with `load()`; use `load()` for file and folder models.
`render` throws an error with `code` `NO_REGIONS` or `NO_CONTEXTS` when there is nothing to draw.
With `context`, it throws `UNKNOWN_CONTEXT` for a name the model lacks, `NO_CONTEXTS` for a model without contexts, `CONTEXT_LINKS` with `links`, and `NO_FLOWS` for a flow diagram with no step in the context.

The formatter is its own pure entry, so the browser bundle of the main entry does not grow:

```js
const { format, FormatError } = require('eventline-axi/format');

const { text, error } = format(source); // never throws
```

`error` is null on success, the `ParseError` when the source does not parse, or a `FormatError` when formatting would have changed the model, which is a formatter bug to report.
On an error `text` is the source unchanged.

A tool that only parses can load the parser on its own, without the rules and the diagram the main entry carries:

```js
const { parse } = require('eventline-axi/parser');

const model = parse(text); // the same parse as the main entry, and it throws the same ParseError
```

`eventline-axi/parser` exports `parse` only; check a thrown error's numeric `line` to tell a `ParseError` from a bug.

## Output Formats

- `toon` (default) - Token-efficient structured output that a TOON decoder reads
- `json` - Full JSON
- `text` - Human-readable text

```bash
npx eventline-axi actors examples/twitter-pure.dsl -f json
```

In `toon` output a string is quoted when TOON would read it as something else: when it is empty, starts or ends with a space, reads as `true`, `false`, `null` or a number, starts with `-`, or holds `,`, `:`, `"`, `\`, `[`, `]`, `{`, `}` or a control character.
Inside the quotes `\\`, `\"`, `\n`, `\r` and `\t` are escapes, as in `"Command \"Customer -> openInvoice\" lists no facts it needs"`.
An empty table cell is left blank, and a decoder reads it as an empty string.
`counts` and `system` are objects, `help` and a system's `constraints` are lists with one `- ` item per line, and the `deps` lists are inline lists such as `dependsOn[2]: "event:item-added","view:CartSummary"`.

`actors` lists every actor, then every declared service, one row each.
`kind` is `actor` or `service`.
A service leaves `auth`, `tier`, `mfa` and `scope` blank, shows its team in `team`, its `kind` as written in `component`, and its other attributes in `attributes`, as `critical: true`.
When the model declares a worker, a `workers` table with `name`, `attributes` and `notes` follows the actors table, one row per worker in written order; `attributes` is `key: value` pairs joined by `, `, and `notes` its `@note` texts joined by `; `.
With `-f json`, `actors` then prints `{"actors": [...], "workers": [...]}` instead of the plain array it prints for a model with no worker.
`parse` counts services after actors and prints a `services` table with `name`, `team`, `component` and `attributes` after the actors table.
`counts` has `contexts`, the number of context names, after `actors`, in the home view and in `parse`.
In `contexts` the `uses` and `usedBy` cells join names with `, `, and `-f json` gives them as arrays.
The home view's `-f json` adds `contexts`, the same rows, for a large model.

## Design Principles

Follows the [AXI](http://axi.md) 10 principles for agent-ergonomic CLI:
- Token-efficient TOON output
- Minimal default schemas (3-4 fields)
- Pre-computed aggregates (counts)
- Definitive empty states
- Contextual disclosure (next-step hints)
- Content-first home view
