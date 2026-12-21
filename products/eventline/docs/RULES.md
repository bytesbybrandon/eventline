# Validation rules

`eventline-axi validate` checks a model against these rules, and `check(model, { profile })` or `check(model, { profiles })` does the same in code.
Each finding says what is wrong, where, and why it matters.

## Profiles

| Profile | Includes | Use it when |
| :--- | :--- | :--- |
| `core` (default) | the language rules | You want to know the file is sound |
| `workshop` | core, plus the guidelines, all as info | You are still exploring and want hints, not warnings |
| `eventmodeling` | core, plus the guidelines | You are designing a system and want the method checked |
| `slicerm` | eventmodeling, stricter | A slice is a unit of delivery that someone plans and builds |

```bash
npx -y eventline-axi validate model.dsl --profile eventmodeling
npx -y eventline-axi rules --profile slicerm
```

A profile belongs to a namespace and is written `namespace:name`, so `eventline:slicerm`; a bare name means `eventline`.
`--profile` can be given more than once, and `check` takes `profiles: [...]`: profiles apply in order, and later ones win.
An extension can add its own profiles, such as `arch:design`, which can include eventline's.

| Profile | Definition |
| :--- | :--- |
| `eventline:core` | `{}` |
| `eventline:workshop` | `{ includes: ['eventline:eventmodeling'], demote: 'info' }` |
| `eventline:eventmodeling` | `{}` |
| `eventline:slicerm` | `{ includes: ['eventline:eventmodeling'], severity: { 'eventline.event-contract-mismatch': 'warn', 'eventline.slice-multiple-views': 'warn', 'eventline.automation-reads-event': 'warn' } }` |

`includes` applies other profiles first, `severity` sets the level of a rule written `namespace.rule`, and `demote: 'info'` reports every rule the includes turn on as info, leaving core rules alone.
Which rules a profile turns on is each rule's own profile.
The `slicerm` field that `RULES` and `eventline-axi rules --format json` give the three rules `eventline:slicerm` raises repeats its `severity` map, and is deprecated in favour of the profile.

## What a finding holds

| Field | Meaning |
| :--- | :--- |
| `severity` | `error` cannot mean what it says, `warn` is almost always a mistake, `info` is worth a second look |
| `rule`, `category`, `profile` | which rule, what kind of problem, and which profile it belongs to |
| `namespace`, `tier` | who owns the rule (`eventline`, or an extension's namespace) and its tier |
| `line`, `endLine` | where it starts and ends in the file |
| `subject` | the command, view, policy or boundary it is about, with its own `line` and `endLine` |
| `slice` | the `@slice` name of that statement, when it has one |
| `docs` | the link to this page |

`validate` also gives each finding `source`, its file and line, and prints an extension's rule as `namespace.rule`.

## Namespaces and tiers

Every rule here is in the `eventline` namespace and the `core` tier.
An extension's rules have its namespace and the `extension` tier, and run only when it is loaded.
The `invariant` tier holds errors that mean the model cannot be read, such as parse errors and the kernel's load errors; no profile can change them and no `@accept` can cover them.

| Tier | What it is | A profile can change its severity | `@accept` can cover it |
| :--- | :--- | :--- | :--- |
| `invariant` | the model cannot be read | no | no |
| `core` | eventline's rules | yes | yes |
| `extension` | rules an extension adds | yes | yes |

`@accept(rule="many-events", reason="...")` and `@accept(rule="eventline.many-events", reason="...")` are the same; `@accept(rule="arch.x", reason="...")` names an extension's rule.
An `@accept` for a namespace that is not loaded is counted in `unchecked-namespace`.

## All rules

| Rule | Namespace | Tier | Profile | Severity | Category |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [`on-facts`](#on-facts) | eventline | core | core | error | references |
| [`from-facts`](#from-facts) | eventline | core | core | warn | references |
| [`unknown-boundary`](#unknown-boundary) | eventline | core | core | error | boundary |
| [`boundary-arity`](#boundary-arity) | eventline | core | core | warn | boundary |
| [`view-from-view`](#view-from-view) | eventline | core | core | error | references |
| [`view-sources`](#view-sources) | eventline | core | core | warn | structure |
| [`no-events`](#no-events) | eventline | core | core | warn | structure |
| [`missing-default`](#missing-default) | eventline | core | core | warn | structure |
| [`always-repeated`](#always-repeated) | eventline | core | core | warn | structure |
| [`command-signature-mismatch`](#command-signature-mismatch) | eventline | core | core | warn | structure |
| [`default-rejects`](#default-rejects) | eventline | core | core | warn | structure |
| [`duplicate-default`](#duplicate-default) | eventline | core | core | warn | structure |
| [`default-not-last`](#default-not-last) | eventline | core | core | warn | structure |
| [`empty-guard`](#empty-guard) | eventline | core | core | warn | structure |
| [`duplicate-guard`](#duplicate-guard) | eventline | core | core | warn | structure |
| [`rejection-as-event`](#rejection-as-event) | eventline | core | core | info | structure |
| [`optional-on`](#optional-on) | eventline | core | core | warn | references |
| [`command-inputs`](#command-inputs) | eventline | core | core | info | structure |
| [`command-boundary`](#command-boundary) | eventline | core | core | info | boundary |
| [`boundaries`](#boundaries) | eventline | core | core | info | boundary |
| [`unknown-actor`](#unknown-actor) | eventline | core | core | info | references |
| [`lagging-guard`](#lagging-guard) | eventline | core | core | warn | references |
| [`list-read-guard`](#list-read-guard) | eventline | core | core | warn | references |
| [`freshness`](#freshness) | eventline | core | core | info | references |
| [`policy-guard`](#policy-guard) | eventline | core | core | info | structure |
| [`unpublished-event`](#unpublished-event) | eventline | core | core | warn | boundary |
| [`assumed-events`](#assumed-events) | eventline | core | core | info | references |
| [`event-naming`](#event-naming) | eventline | core | core | warn | naming |
| [`query-returns`](#query-returns) | eventline | core | core | warn | structure |
| [`projection-trigger`](#projection-trigger) | eventline | core | core | warn | triggers |
| [`source-system`](#source-system) | eventline | core | core | warn | structure |
| [`confidence-placement`](#confidence-placement) | eventline | core | core | warn | structure |
| [`confidence-level`](#confidence-level) | eventline | core | core | warn | structure |
| [`duplicate-id`](#duplicate-id) | eventline | core | core | error | references |
| [`id-conflict`](#id-conflict) | eventline | core | core | error | references |
| [`command-trigger`](#command-trigger) | eventline | core | core | info | triggers |
| [`trigger-name`](#trigger-name) | eventline | core | core | warn | triggers |
| [`service-kind`](#service-kind) | eventline | core | core | warn | attributes |
| [`worker-kind-conflict`](#worker-kind-conflict) | eventline | core | core | error | references |
| [`flow-step`](#flow-step) | eventline | core | core | error | references |
| [`ambiguous-name`](#ambiguous-name) | eventline | core | core | error | references |
| [`unknown-context`](#unknown-context) | eventline | core | core | error | references |
| [`flow-gap`](#flow-gap) | eventline | core | core | warn | triggers |
| [`worker-unused`](#worker-unused) | eventline | core | core | warn | hints |
| [`trigger-type`](#trigger-type) | eventline | core | core | warn | triggers |
| [`trigger-route`](#trigger-route) | eventline | core | core | warn | routes |
| [`scenario-name`](#scenario-name) | eventline | core | core | warn | scenarios |
| [`scenario-empty`](#scenario-empty) | eventline | core | core | warn | scenarios |
| [`scenario-duplicate`](#scenario-duplicate) | eventline | core | core | warn | scenarios |
| [`link-target`](#link-target) | eventline | core | core | warn | links |
| [`link-url`](#link-url) | eventline | core | core | warn | links |
| [`scenario-steps`](#scenario-steps) | eventline | core | core | warn | scenarios |
| [`scenario-unknown-event`](#scenario-unknown-event) | eventline | core | core | warn | scenarios |
| [`scenario-then-mismatch`](#scenario-then-mismatch) | eventline | core | core | warn | scenarios |
| [`schedule-invalid`](#schedule-invalid) | eventline | core | core | warn | schedule |
| [`accept-invalid`](#accept-invalid) | eventline | core | core | warn | structure |
| [`accept-unused`](#accept-unused) | eventline | core | core | info | hints |
| [`hotspot-invalid`](#hotspot-invalid) | eventline | core | core | warn | structure |
| [`hotspot-open`](#hotspot-open) | eventline | core | eventmodeling | info | hints |
| [`unsourced-tag-value`](#unsourced-tag-value) | eventline | core | core | warn | fields |
| [`tags-on-recording`](#tags-on-recording) | eventline | core | core | warn | fields |
| [`unknown-tag-query`](#unknown-tag-query) | eventline | core | core | warn | fields |
| [`unsourced-tag-query`](#unsourced-tag-query) | eventline | core | core | warn | fields |
| [`unknown-append-item`](#unknown-append-item) | eventline | core | core | error | boundary |
| [`split-guard`](#split-guard) | eventline | core | core | warn | boundary |
| [`guard-outside-append`](#guard-outside-append) | eventline | core | core | warn | boundary |
| [`unknown-return`](#unknown-return) | eventline | core | core | error | references |
| [`unsourced-return-field`](#unsourced-return-field) | eventline | core | core | warn | fields |
| [`inline-foreign-event`](#inline-foreign-event) | eventline | core | core | warn | references |
| [`strong-async-read`](#strong-async-read) | eventline | core | core | warn | references |
| [`unknown-await`](#unknown-await) | eventline | core | core | error | references |
| [`unrelated-await`](#unrelated-await) | eventline | core | core | warn | references |
| [`inline-await`](#inline-await) | eventline | core | core | warn | references |
| [`unknown-annotation`](#unknown-annotation) | eventline | core | core | warn | references |
| [`unchecked-namespace`](#unchecked-namespace) | eventline | core | core | info | references |
| [`unsourced-event-field`](#unsourced-event-field) | eventline | core | eventmodeling | warn | fields |
| [`unsourced-view-field`](#unsourced-view-field) | eventline | core | eventmodeling | warn | fields |
| [`event-contract-mismatch`](#event-contract-mismatch) | eventline | core | eventmodeling | warn | fields |
| [`dependency-cycle`](#dependency-cycle) | eventline | core | eventmodeling | warn | order |
| [`slice-multiple-commands`](#slice-multiple-commands) | eventline | core | eventmodeling | warn | slices |
| [`slice-multiple-views`](#slice-multiple-views) | eventline | core | eventmodeling | info | slices |
| [`automation-reads-event`](#automation-reads-event) | eventline | core | eventmodeling | info | slices |
| [`slice-no-scenario`](#slice-no-scenario) | eventline | core | eventmodeling | info | scenarios |
| [`id-coverage`](#id-coverage) | eventline | core | eventmodeling | info | hints |
| [`translation-no-dedupe`](#translation-no-dedupe) | eventline | core | eventmodeling | info | fields |
| [`many-events`](#many-events) | eventline | core | eventmodeling | info | hints |
| [`event-declared-unused`](#event-declared-unused) | eventline | core | eventmodeling | info | hints |
| [`cross-context-read`](#cross-context-read) | eventline | core | eventmodeling | info | references |
| [`worker-undeclared`](#worker-undeclared) | eventline | core | eventmodeling | info | references |
| [`view-many-sources`](#view-many-sources) | eventline | core | eventmodeling | info | hints |
| [`deprecated-construct`](#deprecated-construct) | eventline | core | eventmodeling | info | hints |
| [`rejection-uncovered`](#rejection-uncovered) | eventline | core | slicerm | warn | scenarios |
| [`route-duplicate`](#route-duplicate) | eventline | core | slicerm | warn | routes |

## Categories

| Category | What it covers |
| :--- | :--- |
| `structure` | A statement is missing something it needs |
| `order` | Things depend on each other in a way no order can satisfy |
| `boundary` | Consistency scopes and the edges between contexts |
| `fields` | Information that appears from nowhere |
| `references` | A name points at something that is not there |
| `naming` | Names that break the project convention |
| `routes` | How triggers reach commands and read models |
| `schedule` | When timers fire |
| `scenarios` | Given, when, then examples |
| `triggers` | What a person or system uses to reach a command or read model |
| `links` | Links between diagrams |
| `slices` | What belongs together in one unit of delivery |
| `attributes` | What an actor or service attribute says |
| `hints` | Allowed, but often worth a second look |

## Core rules

These are always on.
They report a language that is wrong or inconsistent: a statement that cannot mean what it says.

### on-facts

**A read model listed in on [...].**
Severity: error.
Category: references.

on [...] lists the events a command needs.
A read model is read with from [...], not on.

How to fix it: Move the read model to from [...], or list the event the read model is built from.

### from-facts

**Reads a read model that is not declared.**
Severity: warn.
Category: references.

from [...] names a read model that no declaration defines, so nothing says what it holds.

How to fix it: Declare the read model, or fix the name.

### unknown-boundary

**Command is in a boundary that is not declared.**
Severity: error.
Category: boundary.

in Name(key) scopes a command to a boundary, and no boundary statement defines it.

How to fix it: Add boundary Name(key), or fix the name.

### boundary-arity

**A command binds a boundary with the wrong number of keys.**
Severity: warn.
Category: boundary.

in Name(...) gives one argument per key the boundary declares, in order, as any expression.
A binding with more or fewer arguments than the boundary declares keys names a consistency scope the model does not define.
Commas inside brackets or strings do not separate arguments, and argument names are not compared with key names.

How to fix it: Give one argument per declared key, or change the boundary declaration.

Instead of:

```text
// counterexample
actor user
event order-placed { orderId, tenantId }
boundary Order(orderId, tenantId)

user -> place(orderId, tenantId) in Order(orderId)
  on [order-placed*(orderId)]
  --[default]--> [order-placed { orderId, tenantId }]
```

write:

```text
actor user
event order-placed { orderId, tenantId }
boundary Order(orderId, tenantId)

user -> place(orderId, tenantId) in Order(orderId, tenantId)
  on [order-placed*(orderId)]
  --[default]--> [order-placed { orderId, tenantId }]
```

### view-from-view

**A read model projects from a read model.**
Severity: error.
Category: references.

Read models are folds over events.
A read model cannot be built from another read model.

How to fix it: List the events the second read model needs, not the read model.

### view-sources

**A read model has no source events.**
Severity: warn.
Category: structure.

A read model with no events folds nothing.

How to fix it: List the events it projects from between the brackets.

### no-events

**A command never records an event.**
Severity: warn.
Category: structure.

Every command records at least one event on its happy path, or nothing happened.
Its always events count unless every outcome refuses.

How to fix it: Add events to the --[default]--> branch.

### missing-default

**A command has no default branch.**
Severity: warn.
Category: structure.

The default branch is the happy path.
Without it a reader cannot tell what success looks like.
A command with an always edge needs none, because its always events are recorded when no guarded branch matches.

How to fix it: Add --[default]--> [ ... ] as the last branch.

### always-repeated

**A branch records an event its always edge records.**
Severity: warn.
Category: structure.

An always edge records its events in the same write as whichever branch runs, so a branch that lists one of them too records it twice.

How to fix it: Remove the event from the branch; the always edge already records it.

### command-signature-mismatch

**Two declarations of one command take different parameters.**
Severity: warn.
Category: structure.

A command written by several actors, or written twice, is one command, so it takes one parameter list.
A different list usually means two commands that need two names.

How to fix it: Give every declaration the same parameters, or rename one command.

Instead of:

```text
alice -> save(id)
  --[default]--> [item-saved { id }]
bob -> save(other)
  --[default]--> [other-saved { other }]
```

write:

```text
alice -> save(id)
  --[default]--> [item-saved { id }]
bob -> save(id)
  --[default]--> [item-saved { id }]
```

### default-rejects

**The default branch refuses.**
Severity: warn.
Category: structure.

The default branch should record events.
A refusal belongs on a guarded branch.

How to fix it: Put the refusal on a --[guard]--> reject CODE branch.

### duplicate-default

**A command has more than one default branch.**
Severity: warn.
Category: structure.

Branches are tried in order and the first one that matches runs, so only the first default can ever run.

How to fix it: Keep one --[default]--> branch, or give the others a guard.

Instead of:

```text
user -> choose(id)
  --[default]--> [choice-made { id }]
  --[default]--> [other-made { id }]
```

write:

```text
user -> choose(id)
  --[other]--> [other-made { id }]
  --[default]--> [choice-made { id }]
```

### default-not-last

**A branch comes after the default branch.**
Severity: warn.
Category: structure.

Branches are tried in order and the default always matches, so a branch after it can never run.

How to fix it: Move the --[default]--> branch to the end.

Instead of:

```text
user -> choose(id)
  --[default]--> [choice-made { id }]
  --[later]--> [later-made { id }]
```

write:

```text
user -> choose(id)
  --[later]--> [later-made { id }]
  --[default]--> [choice-made { id }]
```

### empty-guard

**A branch has an empty guard.**
Severity: warn.
Category: structure.

An empty guard states no condition and is not the default, so a reader cannot tell when the branch runs.

How to fix it: Write the condition between the brackets, or write --[default]--> for the happy path.

Instead of:

```text
user -> choose(id)
  --[]--> [choice-made { id }]
  --[default]--> [other-made { id }]
```

write:

```text
user -> choose(id)
  --[default]--> [choice-made { id }]
```

### duplicate-guard

**Two branches of one command have the same guard.**
Severity: warn.
Category: structure.

Branches are tried in order, so the first branch with a guard always wins and the later one with the same guard can never run.

How to fix it: Merge the two branches, or write the condition each one needs.

Instead of:

```text
user -> choose(id)
  --[small]--> [choice-made { id }]
  --[small]--> [other-made { id }]
  --[default]--> [later-made { id }]
```

write:

```text
user -> choose(id)
  --[small]--> [choice-made { id }]
  --[tiny]--> [other-made { id }]
  --[default]--> [later-made { id }]
```

### rejection-as-event

**A rejection written as an event.**
Severity: info.
Category: structure.

An event named ...-rejected usually means nothing was recorded, and then it is a refusal, not an event.

How to fix it: Write --[guard]--> reject CODE when nothing is recorded.

### optional-on

**An on fact marked optional.**
Severity: warn.
Category: references.

A plain fact in on [...], written without *, must have happened.
A * fact reads every matching event and may read none, so it needs no @optional either.

How to fix it: To decide on something that may not have happened, read it as a * fact and branch on its count, as in username-claimed*(username) with --[count(username-claimed) > 0]-->.
Or read a read model with from [...].
On a * fact, drop @optional.

### command-inputs

**A command lists no facts it needs.**
Severity: info.
Category: structure.

Fine for a command that starts something.
Worth a look for one that should depend on what happened before.

How to fix it: Add on [...] or from [...], or leave it if the command creates something.

### command-boundary

**A command states no boundary, tag query or append condition.**
Severity: info.
Category: boundary.

When the model has boundaries, each command should state the consistency scope of its decision: a boundary, a tag query, which in a dynamic consistency boundary is the decision's boundary, or an append condition.

How to fix it: Add in BoundaryName(key), query the events it decides from by tag: on [event*(#tag: value)], or state @append(...).

### boundaries

**No boundary, tag query or append condition declared.**
Severity: info.
Category: boundary.

Commands have no stated consistency scope: no boundary is declared, no command queries events by tag and none states an append condition.

How to fix it: Add boundary Name(key) and put commands in it, query the events a decision reads by tag: on [event*(#tag: value)], or state @append(...).

### unknown-actor

**A command actor is not declared.**
Severity: info.
Category: references.

The actor is neither a declared actor nor a system external.

How to fix it: Declare it with actor Name { ... } or list it under external in the system block.

### lagging-guard

**A rule guarded by a read model that may lag.**
Severity: warn.
Category: references.

A guard that decides from a read model value alone, read without @strong, can let two requests both pass, because the read model may not have caught up with the events.
A guard that also counts events the command reads in on [...] is reference data and stays quiet.

How to fix it: Read the events with a * fact in on [...] and branch on count(...), as in Absence checks.
Or, if the read model is updated in the same write, declare it @update(inline), or mark the read @strong.

### list-read-guard

**A guard reads a field off a list read model.**
Severity: warn.
Category: references.

A read model declared @query(returns=list) or @query(returns=page) gives a set of rows per key, so a guard that reads a field through its alias, such as m.targetId, treats the set as one record.
A read model with no @query states no size and is not checked.
A policy processes a list read model row by row, so its guards are not checked.
A guard that uses the alias with no dot after it, such as m == targetId, is not caught.

How to fix it: Ask about the whole set with count(alias), read a @query(returns=one) read model keyed by both values, or decide from the events with a * fact in on [...] and count(...), as in Absence checks.

Instead of:

```text
// counterexample
readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @query(returns=list)
user -> message(swiperId, targetId, text)
  from [Matches(swiperId) @strong as m]
  --[m.targetId != targetId]--> reject NOT_MATCHED
  --[default]--> [message-sent { swiperId, targetId, text }]
```

write:

```text
user -> message(swiperId, targetId, text)
  on [pair-matched*(swiperId, targetId) as match]
  --[count(match) == 0]--> reject NOT_MATCHED
  --[default]--> [message-sent { swiperId, targetId, text }]
```

### freshness

**A read model is read without a freshness stance.**
Severity: info.
Category: references.

A command that reads a read model decides on something that may be stale.

How to fix it: Add @fresh<10s>, @eventual or @strong to the fact.

### policy-guard

**A policy rule has no guard.**
Severity: info.
Category: structure.

An event-triggered rule with no guard runs on every occurrence.

How to fix it: Add --[condition]--> or leave it if that is intended.

### unpublished-event

**An event crosses a context without being published.**
Severity: warn.
Category: boundary.

A context reads an event another context records but does not list in publishes.

How to fix it: Add the event to publishes of the context that records it, or stop reading it.

### assumed-events

**Events nothing records.**
Severity: info.
Category: references.

No command or policy records these, so the model assumes the facts exist.

How to fix it: Fine for facts from outside.
Otherwise add the command that records them.

### event-naming

**An event name breaks the convention.**
Severity: warn.
Category: naming.

The system block sets event-naming (kebab or pascal) and this event does not follow it.

How to fix it: Rename the event, or set event-naming: none.

### query-returns

**@query returns is not one, list or page.**
Severity: warn.
Category: structure.

The cardinality of a query has three values.

How to fix it: Use returns=one, list or page.

### projection-trigger

**A projection with a trigger.**
Severity: warn.
Category: triggers.

A @projection is never shown, so nothing reaches it through a screen or endpoint.

How to fix it: Remove @trigger or @projection.

### source-system

**@source has no system.**
Severity: warn.
Category: structure.

A translation says where it comes from.

How to fix it: Add system="Name" to @source.

### confidence-placement

**@confidence is not on a recorded event.**
Severity: warn.
Category: structure.

Confidence says how certain one recording of an event is, so it belongs on the event where a command or policy records it.
Anywhere else it is kept and means nothing.

How to fix it: Move @confidence to the event in the branch that records it.

Instead of:

```text
user -> place(id) @confidence(level="low")
  --[default]--> [order-placed { id }]
```

write:

```text
user -> place(id)
  --[default]--> [order-placed { id } @confidence(level="low")]
```

### confidence-level

**A @confidence that cannot be read.**
Severity: warn.
Category: structure.

A confidence has one level, high, medium or low, and may add reason and asOf.
Any other level or key says nothing a reader or tool can rely on.

How to fix it: Write @confidence(level="low") once, with an optional reason="..." and asOf=...

Instead of:

```text
user -> place(id)
  --[default]--> [order-placed { id } @confidence(level="banana")]
```

write:

```text
user -> place(id)
  --[default]--> [order-placed { id } @confidence(level="low")]
```

### duplicate-id

**Two elements share an id.**
Severity: error.
Category: references.

An id names one element across the whole model, so a tool that keeps data by id can find it again after a rename.
Two elements with one id leave the tool unable to tell which is meant.

How to fix it: Give each element its own id, and never reuse an id once tools may have used it.

Instead of:

```text
// counterexample
user -> place(id) @id(order)
  --[default]--> [order-placed { id }]
boundary Order(id) @id(order)
```

write:

```text
user -> place(id) @id(place-order)
  --[default]--> [order-placed { id }]
boundary Order(id) @id(order)
```

### id-conflict

**One element has two ids.**
Severity: error.
Category: references.

A command, context, actor or service written in several blocks is one element, so it has one id; a read model or boundary is defined once in its scope, so it never has two.
Blocks that state different ids leave a tool unsure which one to keep.

How to fix it: Write the same @id on every block that states one, or on one block only.

Instead of:

```text
// counterexample
user -> place(id) @id(place-order)
  --[default]--> [order-placed { id }]
admin -> place(id) @id(place)
  --[default]--> [order-placed { id }]
```

write:

```text
user -> place(id) @id(place-order)
  --[default]--> [order-placed { id }]
admin -> place(id) @id(place-order)
  --[default]--> [order-placed { id }]
```

### command-trigger

**A command does not say what is used to reach it.**
Severity: info.
Category: triggers.

Other commands in the model say.
This one does not, and no policy calls it.

How to fix it: Add @trigger(type=ui, name="...").

### trigger-name

**A trigger has no name.**
Severity: warn.
Category: triggers.

A @trigger names the screen, endpoint, command or agent.

How to fix it: Add name="..."

### service-kind

**A service kind is not one of the allowed values.**
Severity: warn.
Category: attributes.

A service kind says what sort of component it is, and only api, worker, scheduler and gateway are defined, so the diagrams cannot show any other value.

How to fix it: Use one of api, worker, scheduler or gateway, or remove kind.

### worker-kind-conflict

**A name is declared as a worker and as an actor or service.**
Severity: error.
Category: references.

A worker declaration says the name is a processor a policy runs; an actor or service declaration says it is someone or something of its own.
One name cannot be both, and names are compared without regard to case.

How to fix it: Keep one declaration: worker Name for a processor, or service Name { kind: worker } for a component of its own.

Instead of:

```text
// counterexample
worker mailer
service Mailer

order-placed { orderId } -> mailer -> sendReceipt(orderId)
```

write:

```text
service Mailer { kind: worker }

order-placed { orderId } -> mailer -> sendReceipt(orderId)
```

### flow-step

**A flow step names nothing, or more than one thing.**
Severity: error.
Category: references.

Each step of a flow names one command, read model or named policy, found across every context and file of the model.
A name that matches nothing is often a typo; a name that matches a command and a read model, or one element in each of two contexts, cannot say which it means.

How to fix it: Fix the spelling, or rename one of the elements so the step names one.

Instead of:

```text
// counterexample
user -> pay(id)
  -[default]-> [paid { id }]

flow Buy { py }
```

write:

```text
user -> pay(id)
  -[default]-> [paid { id }]

flow Buy { pay }
```

### ambiguous-name

**A name means an element in several contexts.**
Severity: error.
Category: references.

A read model, command, boundary or named policy belongs to its context.
A bare name means the one in the same context, then the one outside any context, then the only context that defines it.
When several other contexts define it, the name cannot say which one it means.

How to fix it: Write the name with its context, such as Shop.Orders.

Instead of:

```text
// counterexample
context A {
  readmodel V(id) = [e*(id)] => { id }
}
context B {
  readmodel V(id) = [e*(id)] => { id }
}
u -> go(id) from [V(id)]
  -[default]-> [e { id }]
```

write:

```text
context A {
  readmodel V(id) = [e*(id)] => { id }
}
context B {
  readmodel V(id) = [e*(id)] => { id }
}
u -> go(id) from [A.V(id)]
  -[default]-> [e { id }]
```

### unknown-context

**A qualified name names a context that does not exist.**
Severity: error.
Category: references.

Context.Name reaches an element of another context, so the part before the dot must be a context of the model.

How to fix it: Fix the context name, or write the name without it.

Instead of:

```text
// counterexample
context A {
  readmodel V(id) = [e*(id)] => { id }
}
u -> go(id) from [B.V(id)]
  -[default]-> [e { id }]
```

write:

```text
context A {
  readmodel V(id) = [e*(id)] => { id }
}
u -> go(id) from [A.V(id)]
  -[default]-> [e { id }]
```

### flow-gap

**Nothing connects two steps of a flow.**
Severity: warn.
Category: triggers.

Each step of a flow leads to the next through an event or a policy: an event the step records that the next step reads, folds or starts on, a policy that reacts to it and runs the next command, or a read model the next step reads.
Without that, the flow as written cannot happen; when nothing in the model leads to the next step at all, the finding says nothing triggers it.

How to fix it: Add the policy or read model that connects them, or fix the order of the steps.

Instead of:

```text
user -> pay(id)
  -[default]-> [paid { id }]
clerk -> ship(id)
  -[default]-> [shipped { id }]

flow Buy { pay, ship }
```

write:

```text
user -> pay(id)
  -[default]-> [paid { id }]
paid { id } -> clerk -> ship(id)
clerk -> ship(id)
  -[default]-> [shipped { id }]

flow Buy { pay, ship }
```

### worker-unused

**A declared worker no policy runs.**
Severity: warn.
Category: hints.

worker Name declares a processor, and no policy rule names it as its worker, so it does nothing in the model.
It is often a typo in the worker name of a policy.

How to fix it: Run it from a policy, fix the name in the policy, or remove the declaration.

Instead of:

```text
worker notification-worker

invoice-paid { invoiceId } -> notifcation-worker -> sendReceipt(invoiceId)
```

write:

```text
worker notification-worker

invoice-paid { invoiceId } -> notification-worker -> sendReceipt(invoiceId)
```

### trigger-type

**A trigger has an unknown type.**
Severity: warn.
Category: triggers.

Types are ui, endpoint, cli and agent.

How to fix it: Use one of them.

### trigger-route

**A trigger route is not METHOD /path.**
Severity: warn.
Category: routes.

Only ui and endpoint triggers have a route, written as METHOD /path.

How to fix it: Write route="POST /audits/{id}/fail", or drop it.

### scenario-name

**A scenario has no name.**
Severity: warn.
Category: scenarios.

Names make scenarios findable.

How to fix it: Name it: scenario "name" {

### scenario-empty

**A scenario has no lines.**
Severity: warn.
Category: scenarios.

An empty scenario checks nothing.

How to fix it: Add its Given, When and Then lines.

### scenario-duplicate

**Two scenarios share a name under one command or read model.**
Severity: warn.
Category: scenarios.

Names must tell scenarios apart.

How to fix it: Rename one.

### link-target

**An @link cannot work.**
Severity: warn.
Category: links.

It names a diagram or box that is not there, or none at all, or a diagram this model cannot draw yet.

How to fix it: Check to= and node= against the diagram.

### link-url

**An @link url is not an address.**
Severity: warn.
Category: links.

A url is an http(s) address or a path.

How to fix it: Write https://... or a path.

### scenario-steps

**A scenario with steps is not complete.**
Severity: warn.
Category: scenarios.

A scenario written as steps has any number of given steps, exactly one when naming the command it sits under, and one then.
Read models and policies take prose scenarios for now.

How to fix it: Add the missing step, or point when at the command above.

### scenario-unknown-event

**A scenario names an event the model does not have.**
Severity: warn.
Category: scenarios.

A given or then step lists an event that no command or policy records or reads.

How to fix it: Fix the name, or add the command that records the event.

### scenario-then-mismatch

**A scenario expects something the command cannot do.**
Severity: warn.
Category: scenarios.

then lists an event the command never records, or rejects with a code the command does not have.

How to fix it: Fix the then step, or add the branch to the command.

Instead of:

```text
user -> other(id)
  --[default]--> [other { id }]
user -> go(id)
  --[default]--> [went { id }]
  scenario "x" {
    when go(id: 1)
    then [other { id: 1 }]
  }
```

write:

```text
user -> other(id)
  --[default]--> [other { id }]
user -> go(id)
  --[default]--> [went { id }]
  scenario "x" {
    when go(id: 1)
    then [went { id: 1 }]
  }
```

### schedule-invalid

**A timer cannot fire.**
Severity: warn.
Category: schedule.

An interval needs a whole number above zero.
A cron expression has five fields, each in range.

How to fix it: Write every 5 minutes, or cron "0 9 * * 1" (minute hour day-of-month month day-of-week).

Instead of:

```text
every 0 minutes
  -> reminder -> sendReminder()
```

write:

```text
every 5 minutes
  -> reminder -> sendReminder()
```

### accept-invalid

**An @accept that cannot work.**
Severity: warn.
Category: structure.

An @accept says the team knowingly keeps something a rule reports, and why.
It needs rule="..." naming a rule in the catalogue, and a reason.

How to fix it: Write @accept(rule="many-events", reason="One fact told in two parts").

### accept-unused

**An @accept that accepts nothing.**
Severity: info.
Category: hints.

The rule it names reports nothing on this statement, so the acceptance is out of date or on the wrong statement.

How to fix it: Remove it, or move it to the statement the rule reports on.

### hotspot-invalid

**A @hotspot that cannot work.**
Severity: warn.
Category: structure.

A hotspot is an open question: @hotspot("text") with an optional kind (question, assumption, request), category (`action`, `data`, `next`, `rule`, `example`, `view`, `who`, `time`) and status (open, resolved).
A request says what must change with concerns="...".

How to fix it: Write @hotspot("Does the guest lose the deposit?", kind=assumption, category=rule).

### unsourced-tag-value

**A tag reads a name the event does not carry.**
Severity: warn.
Category: fields.

A store computes an event's tags from its payload when the event is appended, so a tag value can only read the fields the declaration lists.
A field only a recording computes does not count.

How to fix it: Add the name to the event's field list, or change the tag.

Instead of:

```text
event swiped-right { swiperId } @tags(pair: sorted(swiperId, targetId))

user -> swipeRight(swiperId)
  --[default]--> [swiped-right { swiperId }]
```

write:

```text
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))

user -> swipeRight(swiperId, targetId)
  --[default]--> [swiped-right { swiperId, targetId }]
```

### tags-on-recording

**Tags written where an event is recorded.**
Severity: warn.
Category: fields.

Tags belong to the event, so they are read only from its declaration. @tags on a recording is kept as written and means nothing.

How to fix it: Move the tags to the event's declaration, or declare the event with them: event name { fields } @tags(...).

Instead of:

```text
user -> swipeRight(swiperId)
  --[default]--> [swiped-right { swiperId } @tags(swiper: swiperId)]
```

write:

```text
event swiped-right { swiperId } @tags(swiper: swiperId)

user -> swipeRight(swiperId)
  --[default]--> [swiped-right { swiperId }]
```

### unknown-tag-query

**A decision queries a tag the event does not declare.**
Severity: warn.
Category: fields.

A store finds events by the tags their declaration states, so a query on any other tag, or on an event with no declaration, reads nothing.

How to fix it: Query a tag the event declares, or add it to the declaration: event name { fields } @tags(...).

Instead of:

```text
event swiped-right { swiperId } @tags(swiper: swiperId)

user -> swipeRight(swiperId)
  on [swiped-right*(#pair: swiperId)]
  --[default]--> [swiped-right { swiperId }]
```

write:

```text
event swiped-right { swiperId } @tags(swiper: swiperId)

user -> swipeRight(swiperId)
  on [swiped-right*(#swiper: swiperId)]
  --[default]--> [swiped-right { swiperId }]
```

### unsourced-tag-query

**A tag query reads a name the command does not have.**
Severity: warn.
Category: fields.

A decision computes its query before it reads anything, so a query value can only read the command's parameters, its in boundary arguments and its @dedupe or @correlate keys.

How to fix it: Add the name to the command's parameters, or compute the query from what it has.

Instead of:

```text
event swiped-right { swiperId } @tags(swiper: swiperId)

user -> swipeRight(swiperId)
  on [swiped-right*(#swiper: userId)]
  --[default]--> [swiped-right { swiperId }]
```

write:

```text
event swiped-right { swiperId } @tags(swiper: swiperId)

user -> swipeRight(swiperId)
  on [swiped-right*(#swiper: swiperId)]
  --[default]--> [swiped-right { swiperId }]
```

### unknown-append-item

**An append condition names nothing the command reads.**
Severity: error.
Category: boundary.

An append condition can only check what the decision read: its tag queries, the aliases and events in on [...], and its boundary.
A name that selects nothing, an alias several facts share, an @append or @conflict on a command that reads nothing, and an @conflict with no append condition protect nothing.

How to fix it: Name a #tag, an alias, an event or the boundary the command reads, give each fact its own alias, or read the events the decision relies on.

Instead of:

```text
// counterexample
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))

user -> swipeRight(swiperId, targetId) @append(#match)
  on [swiped-right*(#pair: sorted(swiperId, targetId))]
  --[default]--> [swiped-right { swiperId, targetId }]
```

write:

```text
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))

user -> swipeRight(swiperId, targetId) @append(#pair)
  on [swiped-right*(#pair: sorted(swiperId, targetId))]
  --[default]--> [swiped-right { swiperId, targetId }]
```

### split-guard

**A check two regions can each pass during a split.**
Severity: warn.
Category: boundary.

A scope that accepts writes while its regions cannot reach each other lets each region decide alone.
A reject decided from history the command reads, such as a name already taken, can then pass in both regions.

How to fix it: State @split(refuse), keep the scope in one region with @cost(regions=1), or accept the finding with a reason: @accept(rule="split-guard", reason="...").

### guard-outside-append

**A guard decides from a read the append condition leaves out.**
Severity: warn.
Category: boundary.

The append condition makes a write fail when a matching event was appended after the decision read.
A guard that relies on a fact outside it can let two concurrent requests both pass, as a lagging read model can.

How to fix it: Add the fact to @append, or accept the finding with a reason when the overshoot is acceptable: @accept(rule="guard-outside-append", reason="...").

Instead of:

```text
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)

user -> swipeRight(swiperId, targetId) @append(#pair)
  on [swiped-right*(#pair: sorted(swiperId, targetId)), swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[default]--> [swiped-right { swiperId, targetId }]
```

write:

```text
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)

user -> swipeRight(swiperId, targetId) @append(#pair, today)
  on [swiped-right*(#pair: sorted(swiperId, targetId)), swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[default]--> [swiped-right { swiperId, targetId }]
```

### unknown-return

**A command returns an event it never records.**
Severity: error.
Category: references.

A command returns what its write recorded, so its caller learns the result without waiting for a read model.
An alternative in @returns whose event no branch of the command records can never be returned.
Its always events count beside a branch that does not refuse and when no guarded branch matches; a refusing branch records nothing.

How to fix it: Return an event a branch of the command records, or record the event on the branch that should return it.

Instead of:

```text
// counterexample
user -> swipeRight(swiperId, targetId) @returns(match-created)
  --[default]--> [swiped-right { swiperId, targetId }]
```

write:

```text
user -> swipeRight(swiperId, targetId) @returns(swiped-right)
  --[default]--> [swiped-right { swiperId, targetId }]
```

### unsourced-return-field

**A returned shape has a field its recording lacks.**
Severity: warn.
Category: fields.

A shape in @returns is built from the recording of its event on the branch that returns it, so each field must be in that recording: one it lists, plain or computed, or, for a recording with no field list, one its event declaration lists.

How to fix it: Record the field on every branch that returns the shape, or drop it from the shape.

Instead of:

```text
// counterexample
user -> swipeRight(swiperId, targetId) @returns(Match { matchId } from pair-matched)
  --[default]--> [pair-matched { swiperId, targetId }]
```

write:

```text
user -> swipeRight(swiperId, targetId) @returns(Match { swiperId, targetId } from pair-matched)
  --[default]--> [pair-matched { swiperId, targetId }]
```

### inline-foreign-event

**An inline read model folds an event from another store.**
Severity: warn.
Category: references.

An inline read model is updated in the same transaction as the write that records its events, so every event it folds must be recorded in its own store: its context, or the model outside any context.
An event recorded only in another context arrives later, and one nothing in the model records arrives from outside, so no write could update the read model in the same transaction.

How to fix it: Declare the read model @update(async), or fold only events its own context records.

Instead of:

```text
// counterexample
context Billing {
  user -> openInvoice(invoiceId)
    --[default]--> [invoice-opened { invoiceId }]
}
context Shipping {
  readmodel Labels(invoiceId) = [invoice-opened*(invoiceId)] => { invoiceId } @update(inline)
}
```

write:

```text
context Billing {
  user -> openInvoice(invoiceId)
    --[default]--> [invoice-opened { invoiceId }]
}
context Shipping {
  readmodel Labels(invoiceId) = [invoice-opened*(invoiceId)] => { invoiceId } @update(async)
}
```

### strong-async-read

**A @strong read of an async read model.**
Severity: warn.
Category: references.

@strong asks for data current up to every committed write, which only an inline read model provides.
An async read model is updated by a projector after the write commits, so it can lag, and waiting for a position gives read-your-own-writes, not @strong.

How to fix it: Declare the read model @update(inline) if it is updated in the same write, or read it @eventual or @fresh<...> and decide from events in on [...].

Instead of:

```text
// counterexample
user -> report(key)
  from [ClickStats(key) @strong as stats]
  --[stats.clicks > 1000]--> reject TOO_POPULAR
  --[default]--> [short-url-reported { key }]
readmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } @update(async)
```

write:

```text
user -> follow(key)
  --[default]--> [short-url-followed { key }]
user -> report(key)
  from [ClickStats(key) @strong as stats]
  --[stats.clicks > 1000]--> reject TOO_POPULAR
  --[default]--> [short-url-reported { key }]
readmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } @update(inline)
```

### unknown-await

**A read model awaits a command that returns no position.**
Severity: error.
Category: references.

A read model with @awaits lets a query carry the position a named command returned and wait until the projection reaches it.
A name that is no command, or a command that does not state @position or can record nothing, gives the caller no position to pass.

How to fix it: Name a command that states @position and records an event, or add @position to the command.

Instead of:

```text
// counterexample
user -> swipeRight(swiperId, targetId)
  --[default]--> [pair-matched { swiperId, targetId }]
readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @awaits(swipeRight)
```

write:

```text
user -> swipeRight(swiperId, targetId) @position
  --[default]--> [pair-matched { swiperId, targetId }]
readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @awaits(swipeRight)
```

### unrelated-await

**A read model awaits a command whose events it does not fold.**
Severity: warn.
Category: references.

A position wait ends when the projection reaches the write.
A read model that folds none of the events the named command records never moves for that write, so the wait tells the caller nothing about its own write.

How to fix it: Name a command whose events the read model folds, or fold the event the command records.

Instead of:

```text
// counterexample
user -> swipeRight(swiperId, targetId) @position
  --[default]--> [swiped-right { swiperId, targetId }]
readmodel Views(swiperId) = [profile-viewed*(swiperId)] => { targetId } @awaits(swipeRight)
```

write:

```text
user -> swipeRight(swiperId, targetId) @position
  --[default]--> [swiped-right { swiperId, targetId }]
readmodel Swipes(swiperId) = [swiped-right*(swiperId)] => { targetId } @awaits(swipeRight)
```

### inline-await

**A read model updated inline waits for a position.**
Severity: warn.
Category: references.

A read model declared @update(inline) is updated in the same transaction as the write that records its events, so it is already current when the command returns.
A position wait on it waits for nothing.

How to fix it: Drop @awaits, or declare the read model @update(async) if a projector updates it after the write.

Instead of:

```text
// counterexample
actor user
event pair-matched { swiperId, targetId }
boundary Swiper(swiperId)

user -> swipeRight(swiperId, targetId) in Swiper(swiperId) @position
  on [pair-matched*(swiperId) as matches]
  --[default]--> [pair-matched { swiperId, targetId }]
readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @update(inline) @awaits(swipeRight)
```

write:

```text
actor user
event pair-matched { swiperId, targetId }
boundary Swiper(swiperId)

user -> swipeRight(swiperId, targetId) in Swiper(swiperId) @position
  on [pair-matched*(swiperId) as matches]
  --[default]--> [pair-matched { swiperId, targetId }]
readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @update(async) @awaits(swipeRight)
```

### unknown-annotation

**An annotation eventline does not know.**
Severity: warn.
Category: references.

eventline keeps any @name it does not know and nothing reads it, so a typo such as @slcie passes silently.

How to fix it: Fix the name, or give a tool's annotation its namespace, as in @arch.op(...).

### unchecked-namespace

**Namespaced annotations or extension blocks no loaded extension checks.**
Severity: info.
Category: references.

eventline keeps @ns.name annotations and extension ns { ... } blocks for the extension that owns ns; without that extension loaded, nothing checks them.

How to fix it: Load the extension to check them, or leave them for the tool that reads them.

## Event Modeling rules

These apply the Event Modeling guidelines.
Turn them on with `--profile eventmodeling`.
They check that information has a source, that work has an order, and that a slice holds what a slice should.

### hotspot-open

**A hotspot is still open.**
Severity: info.
Category: hints.

Someone wrote down something the model does not answer yet.

How to fix it: Answer it in the model, then set status=resolved, or keep it as a known gap.

### unsourced-event-field

**An event carries a field nothing supplies.**
Severity: warn.
Category: fields.

Information flows one way.
An event can only hold what its command was given: its parameters, the boundary key, the facts it needs, or a value it computes.

How to fix it: Add the field to the command, to a fact it needs, or compute it with name: expression.

Instead of:

```text
boundary Cart(cartId)

user -> addItem(cartId) in Cart(cartId)
  --[default]--> [item-added { cartId, sku }]
```

write:

```text
boundary Cart(cartId)

user -> addItem(cartId, sku) in Cart(cartId)
  --[default]--> [item-added { cartId, sku }]
```

### unsourced-view-field

**A read model shows a field no event carries.**
Severity: warn.
Category: fields.

A read model is a fold over events, so every plain field must be in the payload of an event it projects from.
Computed fields are exempt.

How to fix it: Add the field to an event it reads, or compute it, as in total: count(order-placed*(id)).

Instead of:

```text
user -> addItem(cartId, sku)
  --[default]--> [item-added { cartId, sku }]
readmodel Cart(cartId) = [item-added*(cartId)] => { cartId, total }
```

write:

```text
user -> addItem(cartId, sku)
  --[default]--> [item-added { cartId, sku }]
readmodel Cart(cartId) = [item-added*(cartId)] => { cartId, items: count(item-added*(cartId)) }
```

### event-contract-mismatch

**A recording does not match its event declaration.**
Severity: warn, warn with `--profile slicerm`.
Category: fields.

An event declared with a field list has one payload.
Each place that records it must carry every declared field and no plain field the declaration lacks.
A computed field (name: expression) counts as carrying the declared field of that name, and computed fields the declaration lacks are allowed.

How to fix it: Change the recording to carry the declared fields, or change the declaration.

Instead of:

```text
event item-added { cartId, sku }
user -> add(cartId, colour)
  --[default]--> [item-added { cartId, colour }]
```

write:

```text
event item-added { cartId, sku }
user -> add(cartId, sku)
  --[default]--> [item-added { cartId, sku }]
```

### dependency-cycle

**Commands depend on each other in a loop.**
Severity: warn.
Category: order.

Commands wait for events that others record.
If they wait on each other in a loop, no order of work can start.
A command that reads events it records itself is fine: that is how a decision checks what already happened.

How to fix it: Break the loop with an event that does not depend on the others, or mark one fact as coming from outside.

### slice-multiple-commands

**One slice holds several commands.**
Severity: warn.
Category: slices.

A write slice has one command.
A command can record several events.
Two commands are two slices.

How to fix it: Give each command its own @slice name.

### slice-multiple-views

**One slice defines several read models.**
Severity: info, warn with `--profile slicerm`.
Category: slices.

A slice owns one query.
Several read models in one slice invite several queries where one shaped for the reader would do.
Reading read models that other slices define is always fine.

How to fix it: Fold them into one read model shaped for how it is read, or give each its own @slice.

### automation-reads-event

**An automation starts straight from an event.**
Severity: info, warn with `--profile slicerm`.
Category: slices.

Event Modeling starts an automation from a to-do read model that lists the pending work, so the work is visible and the automation can resume it after a failure or a restart.
Starting straight from the event is valid, because the command the automation calls checks consistency against events, but the pending work is then visible nowhere.

How to fix it: Write a to-do read model fed by the event and start from it, so pending work is visible and resumable: "x-happened from [PendingWorker] -> worker -> go(id)", or "from [PendingWorker] -> worker -> go(id)" to start from the read model alone.

Instead of:

```text
user -> start(id)
  --[default]--> [x-happened { id }]
x-happened { id } -> w -> go(id)
```

write:

```text
user -> start(id)
  --[default]--> [x-happened { id }]
readmodel Todo(id) = [x-happened*(id)] => { id }
x-happened from [Todo] -> w -> go(id)
```

### slice-no-scenario

**Commands and read models have no scenario.**
Severity: info.
Category: scenarios.

A slice is specified with a given, when, then example.
This counts the commands and read models that have none.
Models that keep scenarios elsewhere can ignore it.

How to fix it: Add scenario "name" { ... } under the command or read model.

### id-coverage

**Some elements of a kind have ids, others do not.**
Severity: info.
Category: hints.

Ids are optional, but a tool keyed by id loses track of the elements without one when they are renamed.
This counts them once a model has started using ids for a kind.

How to fix it: Add @id(...) to the elements without one, or leave them if no tool keeps data about them.

Instead of:

```text
user -> place(id) @id(place-order)
  --[default]--> [order-placed { id }]
user -> cancel(id)
  --[default]--> [order-cancelled { id }]
```

write:

```text
user -> place(id) @id(place-order)
  --[default]--> [order-placed { id }]
user -> cancel(id) @id(cancel-order)
  --[default]--> [order-cancelled { id }]
```

### translation-no-dedupe

**An outside fact has no deduplication key.**
Severity: info.
Category: fields.

A command issued by an outside system is a fact someone else recorded.
It can be delivered twice, so the model says which field tells a repeat from a new one. @dedupe names it, and @correlate names the field that ties the fact to something here.
Both count as supplying that field to the events and read models that carry it.

How to fix it: Add @dedupe(eventId) to the command, read model or policy that consumes the fact.

Instead of:

```text
system S { external: carrier (translator) }
carrier -> scanReceived(parcelId)
  --[default]--> [parcel-scanned { parcelId }]
```

write:

```text
system S { external: carrier (translator) }
carrier -> scanReceived(parcelId) @dedupe(scanId)
  --[default]--> [parcel-scanned { parcelId, scanId }]
```

### many-events

**A happy path records several events.**
Severity: info.
Category: hints.

Right when they are one fact told in parts.
If they are two steps, a policy can take the second.

How to fix it: Keep them if they are one fact, otherwise split the second into a policy.

### event-declared-unused

**A declared event nothing uses.**
Severity: info.
Category: hints.

event name { fields } writes an event down before anything records it.
Nothing records this one, checks it with on [...], folds it in a read model or starts an automation from it yet.

How to fix it: Record it from a command or policy, read it, or remove the declaration.

Instead of:

```text
event item-added { cartId, sku }
user -> openCart(cartId)
  --[default]--> [cart-opened { cartId }]
```

write:

```text
event item-added { cartId, sku }
user -> addItem(cartId, sku)
  --[default]--> [item-added { cartId, sku }]
```

### cross-context-read

**A context reads another context's read model.**
Severity: info.
Category: references.

Bounded contexts usually integrate through the events one publishes and the other reads, so each keeps its own read models.
Reading another context's read model ties the two together.

How to fix it: Build a read model in this context from the events the other context publishes, or accept the finding with a reason.

Instead of:

```text
context A {
  readmodel V(id) = [e*(id)] => { id }
}
context B {
  u -> go(id) from [A.V(id)]
    -[default]-> [f { id }]
}
```

write:

```text
context A {
  readmodel V(id) = [e*(id)] => { id }
}
context B {
  readmodel W(id) = [e*(id)] => { id }
  u -> go(id) from [W(id)]
    -[default]-> [f { id }]
}
```

### worker-undeclared

**A policy runs a worker that is not declared.**
Severity: info.
Category: references.

The model declares some workers, so a worker name it does not declare, as a worker or as a service, is likely a typo or a worker left out.
Only checked when the model declares at least one worker.

How to fix it: Declare it with worker Name, or fix the name.

Instead of:

```text
worker notification-worker

invoice-paid { invoiceId } -> notification-worker -> sendReceipt(invoiceId)
invoice-paid { invoiceId } -> fanout-worker -> fanOut(invoiceId)
```

write:

```text
worker notification-worker
worker fanout-worker

invoice-paid { invoiceId } -> notification-worker -> sendReceipt(invoiceId)
invoice-paid { invoiceId } -> fanout-worker -> fanOut(invoiceId)
```

### view-many-sources

**Four or more events feed one read model.**
Severity: info.
Category: hints.

Combining streams is fine, but each event ties the read model to the command that records it, so fewer is easier to change.

How to fix it: Check that every source is needed.

### deprecated-construct

**A construct is moving to an extension.**
Severity: info.
Category: hints.

A few constructs describe how a system is run or shown rather than what it does, and each will move to an extension.
The rule reports a construct only once its replacement is published; until 2.0 the construct keeps working as before.

How to fix it: Write the fact with the extension the message names, as its migration notes show.

## Stricter rules

These are for tools where a slice is one unit of delivery, such as SliceRM.
Turn them on with `--profile slicerm`, which includes the Event Modeling rules.
The profile also raises a few Event Modeling rules from a hint to a warning.

### rejection-uncovered

**A rejection code has no scenario.**
Severity: warn.
Category: scenarios.

Each way a command can refuse is a behaviour to specify.
Only checked when the model has scenarios at all.

How to fix it: Add a scenario whose text names the code.

### route-duplicate

**Two commands or read models share a method and route.**
Severity: warn.
Category: routes.

One route in one context should reach one thing.
Two triggers reaching the same command are fine.

How to fix it: Give one of them its own route.
