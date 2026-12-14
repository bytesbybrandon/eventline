'use strict';

/*
 * Every rule `check` can report, in one place. The reference page (docs/RULES.md) is generated from this
 * list, `eventline-axi rules` prints it, and a test fails if a rule reports an id that is not here.
 *
 *   profile   core: the language is wrong or inconsistent. Always on.
 *             workshop: the eventmodeling rules, every one reported as info. For exploring a model before it is meant to be right.
 *             eventmodeling: Event Modeling guidelines. Opt in with --profile eventmodeling.
 *             slicerm: stricter, for tools that treat a slice as one unit of delivery. Includes eventmodeling.
 *   severity  error: the model cannot mean what it says. warn: a gap that is almost always a mistake.
 *             info: worth a second look. `slicerm` may raise a rule's severity (see `slicerm`).
 *   category  the kind of thing that is wrong, so a tool can group findings.
 */

const CATEGORIES = {
  structure: 'A statement is missing something it needs',
  order: 'Things depend on each other in a way no order can satisfy',
  boundary: 'Consistency scopes and the edges between contexts',
  fields: 'Information that appears from nowhere',
  references: 'A name points at something that is not there',
  naming: 'Names that break the project convention',
  routes: 'How triggers reach commands and read models',
  schedule: 'When timers fire',
  scenarios: 'Given, when, then examples',
  triggers: 'What a person or system uses to reach a command or read model',
  links: 'Links between diagrams',
  slices: 'What belongs together in one unit of delivery',
  attributes: 'What an actor or service attribute says',
  hints: 'Allowed, but often worth a second look',
};

const R = (id, profile, severity, category, title, why, fix, extra = {}) => ({ id, profile, severity, category, title, why, fix, ...extra });

const RULES = [
  // ---- core: the language itself ----
  R('on-facts', 'core', 'error', 'references', 'A read model listed in on [...]', 'on [...] lists the events a command needs. A read model is read with from [...], not on.', 'Move the read model to from [...], or list the event the read model is built from.'),
  R('from-facts', 'core', 'warn', 'references', 'Reads a read model that is not declared', 'from [...] names a read model that no declaration defines, so nothing says what it holds.', 'Declare the read model, or fix the name.'),
  R('unknown-boundary', 'core', 'error', 'boundary', 'Command is in a boundary that is not declared', 'in Name(key) scopes a command to a boundary, and no boundary statement defines it.', 'Add boundary Name(key), or fix the name.'),
  R('view-from-view', 'core', 'error', 'references', 'A read model projects from a read model', 'Read models are folds over events. A read model cannot be built from another read model.', 'List the events the second read model needs, not the read model.'),
  R('view-sources', 'core', 'warn', 'structure', 'A read model has no source events', 'A read model with no events folds nothing.', 'List the events it projects from between the brackets.'),
  R('no-events', 'core', 'warn', 'structure', 'A command never records an event', 'Every command records at least one event on its happy path, or nothing happened.', 'Add events to the --[default]--> branch.'),
  R('missing-default', 'core', 'warn', 'structure', 'A command has no default branch', 'The default branch is the happy path. Without it a reader cannot tell what success looks like.', 'Add --[default]--> [ ... ] as the last branch.'),
  R('default-rejects', 'core', 'warn', 'structure', 'The default branch refuses', 'The default branch should record events. A refusal belongs on a guarded branch.', 'Put the refusal on a --[guard]--> reject CODE branch.'),
  R('rejection-as-event', 'core', 'info', 'structure', 'A rejection written as an event', 'An event named ...-rejected usually means nothing was recorded, and then it is a refusal, not an event.', 'Write --[guard]--> reject CODE when nothing is recorded.'),
  R('optional-on', 'core', 'warn', 'references', 'An on fact marked optional', 'A plain fact in on [...], written without *, must have happened. A * fact reads every matching event and may read none, so it needs no @optional either.', 'To decide on something that may not have happened, read it as a * fact and branch on its count, as in username-claimed*(username) with --[count(username-claimed) > 0]-->. Or read a read model with from [...]. On a * fact, drop @optional.'),
  R('command-inputs', 'core', 'info', 'structure', 'A command lists no facts it needs', 'Fine for a command that starts something. Worth a look for one that should depend on what happened before.', 'Add on [...] or from [...], or leave it if the command creates something.'),
  R('command-boundary', 'core', 'info', 'boundary', 'A command states no boundary or tag query', 'When the model has boundaries, each command should state the consistency scope of its decision: a boundary, or a tag query, which in a dynamic consistency boundary is the decision\'s boundary.', 'Add in BoundaryName(key), or query the events it decides from by tag: on [event*(#tag: value)].'),
  R('boundaries', 'core', 'info', 'boundary', 'No boundary or tag query declared', 'Commands have no stated consistency scope: no boundary is declared and no command queries events by tag.', 'Add boundary Name(key) and put commands in it, or query the events a decision reads by tag: on [event*(#tag: value)].'),
  R('unknown-actor', 'core', 'info', 'references', 'A command actor is not declared', 'The actor is neither a declared actor nor a system external.', 'Declare it with actor Name { ... } or list it under external in the system block.'),
  R('lagging-guard', 'core', 'warn', 'references', 'A rule guarded by a read model that may lag', 'A guard that decides from a read model value alone, read without @strong, can let two requests both pass, because the read model may not have caught up with the events. A guard that also counts events the command reads in on [...] is reference data and stays quiet.', 'Read the events with a * fact in on [...] and branch on count(...), as in Absence checks. Or mark the read @strong if the read model is updated in the same write.'),
  R('freshness', 'core', 'info', 'references', 'A read model is read without a freshness stance', 'A command that reads a read model decides on something that may be stale.', 'Add @fresh<10s>, @eventual or @strong to the fact.'),
  R('policy-guard', 'core', 'info', 'structure', 'A policy rule has no guard', 'An event-triggered rule with no guard runs on every occurrence.', 'Add --[condition]--> or leave it if that is intended.'),
  R('unpublished-event', 'core', 'warn', 'boundary', 'An event crosses a context without being published', 'A context reads an event another context records but does not list in publishes.', 'Add the event to publishes of the context that records it, or stop reading it.'),
  R('assumed-events', 'core', 'info', 'references', 'Events nothing records', 'No command or policy records these, so the model assumes the facts exist.', 'Fine for facts from outside. Otherwise add the command that records them.'),
  R('event-naming', 'core', 'warn', 'naming', 'An event name breaks the convention', 'The system block sets event-naming (kebab or pascal) and this event does not follow it.', 'Rename the event, or set event-naming: none.'),
  R('query-returns', 'core', 'warn', 'structure', '@query returns is not one, list or page', 'The cardinality of a query has three values.', 'Use returns=one, list or page.'),
  R('projection-trigger', 'core', 'warn', 'triggers', 'A projection with a trigger', 'A @projection is never shown, so nothing reaches it through a screen or endpoint.', 'Remove @trigger or @projection.'),
  R('source-system', 'core', 'warn', 'structure', '@source has no system', 'A translation says where it comes from.', 'Add system="Name" to @source.'),
  R('command-trigger', 'core', 'info', 'triggers', 'A command does not say what is used to reach it', 'Other commands in the model say. This one does not, and no policy calls it.', 'Add @trigger(type=ui, name="...").'),
  R('trigger-name', 'core', 'warn', 'triggers', 'A trigger has no name', 'A @trigger names the screen, endpoint, command or agent.', 'Add name="..."'),
  R('service-kind', 'core', 'warn', 'attributes', 'A service kind is not one of the allowed values', 'A service kind says what sort of component it is, and only api, worker, scheduler and gateway are defined, so the diagrams cannot show any other value.', 'Use one of api, worker, scheduler or gateway, or remove kind.'),
  R('trigger-type', 'core', 'warn', 'triggers', 'A trigger has an unknown type', 'Types are ui, endpoint, cli and agent.', 'Use one of them.'),
  R('trigger-route', 'core', 'warn', 'routes', 'A trigger route is not METHOD /path', 'Only ui and endpoint triggers have a route, written as METHOD /path.', 'Write route="POST /audits/{id}/fail", or drop it.'),
  R('scenario-name', 'core', 'warn', 'scenarios', 'A scenario has no name', 'Names make scenarios findable.', 'Name it: scenario "name" {'),
  R('scenario-empty', 'core', 'warn', 'scenarios', 'A scenario has no lines', 'An empty scenario checks nothing.', 'Add its Given, When and Then lines.'),
  R('scenario-duplicate', 'core', 'warn', 'scenarios', 'Two scenarios share a name under one command or read model', 'Names must tell scenarios apart.', 'Rename one.'),
  R('link-target', 'core', 'warn', 'links', 'An @link cannot work', 'It names a diagram or box that is not there, or none at all, or a diagram this model cannot draw yet.', 'Check to= and node= against the diagram.'),
  R('link-url', 'core', 'warn', 'links', 'An @link url is not an address', 'A url is an http(s) address or a path.', 'Write https://... or a path.'),
  R('scenario-steps', 'core', 'warn', 'scenarios', 'A scenario with steps is not complete', 'A scenario written as steps has any number of given steps, exactly one when naming the command it sits under, and one then. Read models and policies take prose scenarios for now.', 'Add the missing step, or point when at the command above.'),
  R('scenario-unknown-event', 'core', 'warn', 'scenarios', 'A scenario names an event the model does not have', 'A given or then step lists an event that no command or policy records or reads.', 'Fix the name, or add the command that records the event.'),
  R('scenario-then-mismatch', 'core', 'warn', 'scenarios', 'A scenario expects something the command cannot do', 'then lists an event the command never records, or rejects with a code the command does not have.', 'Fix the then step, or add the branch to the command.',
    { example: { bad: 'user -> other(id)\n  --[default]--> [other { id }]\nuser -> go(id)\n  --[default]--> [went { id }]\n  scenario "x" {\n    when go(id: 1)\n    then [other { id: 1 }]\n  }', good: 'user -> other(id)\n  --[default]--> [other { id }]\nuser -> go(id)\n  --[default]--> [went { id }]\n  scenario "x" {\n    when go(id: 1)\n    then [went { id: 1 }]\n  }' } }),
  R('schedule-invalid', 'core', 'warn', 'schedule', 'A timer cannot fire', 'An interval needs a whole number above zero. A cron expression has five fields, each in range.', 'Write every 5 minutes, or cron "0 9 * * 1" (minute hour day-of-month month day-of-week).',
    { example: { bad: 'every 0 minutes\n  -> reminder -> sendReminder()', good: 'every 5 minutes\n  -> reminder -> sendReminder()' } }),

  R('accept-invalid', 'core', 'warn', 'structure', 'An @accept that cannot work', 'An @accept says the team knowingly keeps something a rule reports, and why. It needs rule="..." naming a rule in the catalogue, and a reason.', 'Write @accept(rule="many-events", reason="One fact told in two parts").'),
  R('accept-unused', 'core', 'info', 'hints', 'An @accept that accepts nothing', 'The rule it names reports nothing on this statement, so the acceptance is out of date or on the wrong statement.', 'Remove it, or move it to the statement the rule reports on.'),
  R('hotspot-invalid', 'core', 'warn', 'structure', 'A @hotspot that cannot work', 'A hotspot is an open question: @hotspot("text") with an optional kind (question, assumption, request), category (`action`, `data`, `next`, `rule`, `example`, `view`, `who`, `time`) and status (open, resolved). A request says what must change with concerns="...".', 'Write @hotspot("Does the guest lose the deposit?", kind=assumption, category=rule).'),
  R('hotspot-open', 'eventmodeling', 'info', 'hints', 'A hotspot is still open', 'Someone wrote down something the model does not answer yet.', 'Answer it in the model, then set status=resolved, or keep it as a known gap.'),

  R('unsourced-tag-value', 'core', 'warn', 'fields', 'A tag reads a name the event does not carry', 'A store computes an event\'s tags from its payload when the event is appended, so a tag value can only read the fields the declaration lists. A field only a recording computes does not count.', 'Add the name to the event\'s field list, or change the tag.',
    { example: { bad: 'event swiped-right { swiperId } @tags(pair: sorted(swiperId, targetId))\n\nuser -> swipeRight(swiperId)\n  --[default]--> [swiped-right { swiperId }]', good: 'event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))\n\nuser -> swipeRight(swiperId, targetId)\n  --[default]--> [swiped-right { swiperId, targetId }]' } }),
  R('tags-on-recording', 'core', 'warn', 'fields', 'Tags written where an event is recorded', 'Tags belong to the event, so they are read only from its declaration. @tags on a recording is kept as written and means nothing.', 'Move the tags to the event\'s declaration, or declare the event with them: event name { fields } @tags(...).',
    { example: { bad: 'user -> swipeRight(swiperId)\n  --[default]--> [swiped-right { swiperId } @tags(swiper: swiperId)]', good: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  --[default]--> [swiped-right { swiperId }]' } }),
  R('unknown-tag-query', 'core', 'warn', 'fields', 'A decision queries a tag the event does not declare', 'A store finds events by the tags their declaration states, so a query on any other tag, or on an event with no declaration, reads nothing.', 'Query a tag the event declares, or add it to the declaration: event name { fields } @tags(...).',
    { example: { bad: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  on [swiped-right*(#pair: swiperId)]\n  --[default]--> [swiped-right { swiperId }]', good: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  on [swiped-right*(#swiper: swiperId)]\n  --[default]--> [swiped-right { swiperId }]' } }),
  R('unsourced-tag-query', 'core', 'warn', 'fields', 'A tag query reads a name the command does not have', 'A decision computes its query before it reads anything, so a query value can only read the command\'s parameters, its in boundary arguments and its @dedupe or @correlate keys.', 'Add the name to the command\'s parameters, or compute the query from what it has.',
    { example: { bad: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  on [swiped-right*(#swiper: userId)]\n  --[default]--> [swiped-right { swiperId }]', good: 'event swiped-right { swiperId } @tags(swiper: swiperId)\n\nuser -> swipeRight(swiperId)\n  on [swiped-right*(#swiper: swiperId)]\n  --[default]--> [swiped-right { swiperId }]' } }),
  // ---- eventmodeling: the guidelines ----
  R('unsourced-event-field', 'eventmodeling', 'warn', 'fields', 'An event carries a field nothing supplies', 'Information flows one way. An event can only hold what its command was given: its parameters, the boundary key, the facts it needs, or a value it computes.', 'Add the field to the command, to a fact it needs, or compute it with name: expression.',
    { example: { bad: 'boundary Cart(cartId)\n\nuser -> addItem(cartId) in Cart(cartId)\n  --[default]--> [item-added { cartId, sku }]', good: 'boundary Cart(cartId)\n\nuser -> addItem(cartId, sku) in Cart(cartId)\n  --[default]--> [item-added { cartId, sku }]' } }),
  R('unsourced-view-field', 'eventmodeling', 'warn', 'fields', 'A read model shows a field no event carries', 'A read model is a fold over events, so every plain field must be in the payload of an event it projects from. Computed fields are exempt.', 'Add the field to an event it reads, or compute it, as in total: count(order-placed*(id)).',
    { example: { bad: 'user -> addItem(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]\nreadmodel Cart(cartId) = [item-added*(cartId)] => { cartId, total }', good: 'user -> addItem(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]\nreadmodel Cart(cartId) = [item-added*(cartId)] => { cartId, items: count(item-added*(cartId)) }' } }),
  R('event-contract-mismatch', 'eventmodeling', 'warn', 'fields', 'A recording does not match its event declaration', 'An event declared with a field list has one payload. Each place that records it must carry every declared field and no plain field the declaration lacks. A computed field (name: expression) counts as carrying the declared field of that name, and computed fields the declaration lacks are allowed.', 'Change the recording to carry the declared fields, or change the declaration.', { slicerm: 'warn',
    example: { bad: 'event item-added { cartId, sku }\nuser -> add(cartId, colour)\n  --[default]--> [item-added { cartId, colour }]', good: 'event item-added { cartId, sku }\nuser -> add(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]' } }),
  R('dependency-cycle', 'eventmodeling', 'warn', 'order', 'Commands depend on each other in a loop', 'Commands wait for events that others record. If they wait on each other in a loop, no order of work can start. A command that reads events it records itself is fine: that is how a decision checks what already happened.', 'Break the loop with an event that does not depend on the others, or mark one fact as coming from outside.'),
  R('slice-multiple-commands', 'eventmodeling', 'warn', 'slices', 'One slice holds several commands', 'A write slice has one command. A command can record several events. Two commands are two slices.', 'Give each command its own @slice name.'),
  R('slice-multiple-views', 'eventmodeling', 'info', 'slices', 'One slice defines several read models', 'A slice owns one query. Several read models in one slice invite several queries where one shaped for the reader would do. Reading read models that other slices define is always fine.', 'Fold them into one read model shaped for how it is read, or give each its own @slice.', { slicerm: 'warn' }),
  R('automation-reads-event', 'eventmodeling', 'info', 'slices', 'An automation starts straight from an event', 'Event Modeling starts an automation from a to-do read model that lists the pending work, so the work is visible and the automation can resume it after a failure or a restart. Starting straight from the event is valid, because the command the automation calls checks consistency against events, but the pending work is then visible nowhere.', 'Write a to-do read model fed by the event and start from it, so pending work is visible and resumable: "x-happened from [PendingWorker] -> worker -> go(id)", or "from [PendingWorker] -> worker -> go(id)" to start from the read model alone.', { slicerm: 'warn',
    example: { bad: 'user -> start(id)\n  --[default]--> [x-happened { id }]\nx-happened { id } -> w -> go(id)', good: 'user -> start(id)\n  --[default]--> [x-happened { id }]\nreadmodel Todo(id) = [x-happened*(id)] => { id }\nx-happened from [Todo] -> w -> go(id)' } }),
  R('slice-no-scenario', 'eventmodeling', 'info', 'scenarios', 'Commands and read models have no scenario', 'A slice is specified with a given, when, then example. This counts the commands and read models that have none. Models that keep scenarios elsewhere can ignore it.', 'Add scenario "name" { ... } under the command or read model.'),
  R('translation-no-dedupe', 'eventmodeling', 'info', 'fields', 'An outside fact has no deduplication key', 'A command issued by an outside system is a fact someone else recorded. It can be delivered twice, so the model says which field tells a repeat from a new one. @dedupe names it, and @correlate names the field that ties the fact to something here. Both count as supplying that field to the events and read models that carry it.', 'Add @dedupe(eventId) to the command, read model or policy that consumes the fact.',
    { example: { bad: 'system S { external: carrier (translator) }\ncarrier -> scanReceived(parcelId)\n  --[default]--> [parcel-scanned { parcelId }]', good: 'system S { external: carrier (translator) }\ncarrier -> scanReceived(parcelId) @dedupe(scanId)\n  --[default]--> [parcel-scanned { parcelId, scanId }]' } }),
  R('many-events', 'eventmodeling', 'info', 'hints', 'A happy path records several events', 'Right when they are one fact told in parts. If they are two steps, a policy can take the second.', 'Keep them if they are one fact, otherwise split the second into a policy.'),
  R('event-declared-unused', 'eventmodeling', 'info', 'hints', 'A declared event nothing uses', 'event name { fields } writes an event down before anything records it. Nothing records this one, checks it with on [...], folds it in a read model or starts an automation from it yet.', 'Record it from a command or policy, read it, or remove the declaration.',
    { example: { bad: 'event item-added { cartId, sku }\nuser -> openCart(cartId)\n  --[default]--> [cart-opened { cartId }]', good: 'event item-added { cartId, sku }\nuser -> addItem(cartId, sku)\n  --[default]--> [item-added { cartId, sku }]' } }),
  R('view-many-sources', 'eventmodeling', 'info', 'hints', 'Four or more events feed one read model', 'Combining streams is fine, but each event ties the read model to the command that records it, so fewer is easier to change.', 'Check that every source is needed.'),

  // ---- slicerm: stricter, for tools where a slice is a unit of delivery ----
  R('rejection-uncovered', 'slicerm', 'warn', 'scenarios', 'A rejection code has no scenario', 'Each way a command can refuse is a behaviour to specify. Only checked when the model has scenarios at all.', 'Add a scenario whose text names the code.'),
  R('route-duplicate', 'slicerm', 'warn', 'routes', 'Two commands or read models share a method and route', 'One route in one context should reach one thing. Two triggers reaching the same command are fine.', 'Give one of them its own route.'),
];

const BY_ID = new Map(RULES.map((r) => [r.id, r]));
const PROFILES = ['core', 'workshop', 'eventmodeling', 'slicerm'];

module.exports = { RULES, BY_ID, CATEGORIES, PROFILES };
