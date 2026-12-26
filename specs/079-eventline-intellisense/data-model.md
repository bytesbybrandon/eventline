# Data model: completion places and the word table

## Places

| Place | Offers | Written with |
|---|---|---|
| Start of a statement | templates; actors, services, events | actors and services as they are; the writer types `->` |
| After `in` | boundaries | their keys |
| After `policy Name =` | events | the name |
| `on [`, a read model's sources | events; `#` offers the event's tags in a command's `on` | the name |
| `from [` | read models | the name |
| A branch's or rule's `[ ]`, scenario `given` and `then` | events | the name |
| An event's `{ }` | that event's fields, then the command's parameters | the name |
| Fact arguments, boundary arguments | the command's parameters, or the read model's | the name |
| A guard | aliases and events the command reads, parameters, `default`, `always` where allowed | `count(name)` for a `*` fact |
| After `reject` | codes used in the model | the code |
| After a policy's `->` | workers and services | the name |
| After a policy's second `->` | commands | parameters |
| `flow { }` steps | commands, read models, named policies | the name |
| `publishes:` in a context | events recorded in that context | the name |
| After `:` in parameters | the usual types, then types the model uses | the type |
| `kind:` in a service | service kinds | the value |
| After `@` | annotations for the statement, fact or recorded event | the accepted form |
| In an annotation | its keys, then the values of a key | the value |
| In `@awaits`, `@append`, `@returns` | the commands that return a position; the tags, aliases and events the command reads and its boundary; the events it records | the name |
| `@accept(rule="` | the rules, where the app passes them | the rule, its title as the sentence |
| `@trigger(type=ui, name="`, `@slice("` | the screens or slices the model names already | the name; Enter keeps a new one |
| Where a name is declared, free text, comments | nothing | |

`always` is offered in a command's guard only, when it has no `always` edge; `default` only when the command has no default branch.

## One entry of the annotation table

| Field | Meaning |
|---|---|
| `on` | what it goes on: command, view, policy, boundary, event, actor, service, worker, context, `read` (a fact in `from`) or `recorded` (an event where it is recorded) |
| `form` | the shortest form the parser accepts, with the caret's position |
| `about` | one sentence: what it is for; held in the sentences' own file, by the entry's name (FR-014) |
| `values` | the allowed words of each key, or of the bare value |
| `once` | may be written once on a statement |

All but `read` and `recorded` are the kernel's own names for what an extension's annotation goes on, so an extension entry has the same shape plus its namespace.
The sentences' file holds the keywords' too; the templates' text stays in completion.
`ANNOTATIONS`, the list of names the library exports, stays and is made from the table.

## An extension's annotations

The app passes a list of these; the file that holds them is data and imports nothing.
The shape is agreed with the frontline engine's work (spec 080).
frontline's file has its own entry in the package's `exports`, `./annotations`, so an editor loads it without the engine, and frontline's rules read names and forms from it.

| Field | Meaning |
|---|---|
| `namespace`, `name` | such as `front` and `message` |
| `on`, `form`, `about` | as above |
| `values` | a list of fixed words, or one of `refusals`, `parameters`, `screens` and `text`, which completion fills from the statement or the model; `[]` when the annotation takes nothing, whose `form` is `''` |

`refusals` gives the command's codes with no text yet, `parameters` the statement's own, `screens` the names `@trigger(type=ui)` uses.
These cover `@front.message` and `@front.empty` today, and the facts spec 080 proposes: `cards`, `aside`, `opens` and `session`.

## Proposed sentences

These become the docs' annotation and keyword tables, so they are reviewed here.

| Annotation | Goes on | Sentence |
|---|---|---|
| `@accept` | command, read model, policy, boundary, worker | The team keeps what a rule reports here, and why. |
| `@append` | command | What the write is checked against: a tag, an alias, an event or the boundary. |
| `@awaits` | read model | A query can carry the position of these commands' writes, and waits until the read model has reached it. |
| `@confidence` | recorded event | How certain this recording is. |
| `@conflict` | command | What the command does when its write fails: try again, or fail. |
| `@correlate` | command, read model, policy | The field that ties an outside fact to something in this system. |
| `@dedupe` | command, read model, policy | The field that tells a repeat of an outside fact from a new one. |
| `@description` | command, read model | Free text about the element. |
| `@eventual` | read in `from` | Any lag is acceptable for this read. |
| `@fresh` | read in `from` | The read may lag by at most this long. |
| `@hotspot` | command, read model, policy, boundary | A question the model does not answer yet. |
| `@id` | any declaration | A stable name, so a tool finds the element again after a rename. |
| `@link` | command, read model, policy, boundary | What this box opens: another diagram, or an address. |
| `@note` | command, read model, policy, boundary, actor, service, worker, context | Free text that diagrams show as a tooltip. |
| `@optional` | read in `from` | The read may find nothing the first time. |
| `@planned` | command, read model, policy | Decided, but not built. |
| `@position` | command | The write returns its position in the store. |
| `@projection` | read model | Other parts of the model read it, and no screen shows it. |
| `@query` | read model | How the read model is read, and whether it gives one row, a list or a page. |
| `@returns` | command | What the caller receives from the write. |
| `@slice` | command, read model, policy | The unit of delivery this belongs to. |
| `@source` | command | The outside system this command translates from. |
| `@split` | boundary, or a command with none | What writes do while regions cannot reach each other. |
| `@state` | command, read model, policy | Work backed by stored state. |
| `@story` | command, read model, policy | The story this belongs to, for tools that track slices. |
| `@strong` | read in `from` | The read must see every committed write. |
| `@tags` | event declaration with fields | The tags a query can find this event by. |
| `@time` | boundary | How time windows are measured here. |
| `@trigger` | command, read model | The screen, endpoint, command line or agent that reaches this. |
| `@update` | read model | Whether it is updated in the same write as its events, or after it. |

| Keyword | Sentence |
|---|---|
| `system` | The system being modelled, and what is outside it. |
| `context` | A part of the model with its own names. |
| `actor` | Someone who starts commands. |
| `service` | A component, inside the system or outside it. |
| `worker` | A processor that policies run. |
| `boundary` | The scope in which a decision stays consistent. |
| `readmodel`, `view` | Data folded from events: what a screen shows or a query returns. |
| `scenario` | An example of what the command or read model above it does. |
| `policy` | A named reaction: when something happens, a worker runs a command or records events. |
| `event` | An event and its fields, declared once. |
| `every` | A policy that runs at an interval. |
| `cron` | A policy that runs at set times. |
| `extension` | Facts for another tool, which eventline keeps and does not read. |
| `flow` | Steps that together make one complete idea, across contexts. |
| `from` | A policy that starts whenever a read model changes. |

## What the generated tables replace in LANGUAGE.md

In "Notes and annotations", the one-line explanations of `@append`, `@conflict`, `@returns`, `@update`, `@position`, `@awaits`, `@split`, `@planned`, `@slice`, `@story` and `@state`, and the sentence that lists all 30 names.
What only that prose says, such as where a note is shown and what a slice holds, stays.
The glossary defines the terms at length and does not change.
