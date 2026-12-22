# eventline language reference

The notation in full: the four primitives, how they map to Event Modeling, how to introduce a model, the validation checklist and the normative grammar.
Worked models are in [EXAMPLES.md](./EXAMPLES.md).
Terms are defined in [GLOSSARY.md](./GLOSSARY.md).

---

## 1. Event Model vs Domain Model in System Design

In classical system design interviews, candidates often get bogged down in static "Domain Models" (class diagrams, ER diagrams, aggregate boundaries, tables).

An **Event Model (`eventmodeling.org`)** is fundamentally superior for system design:

1. **Focus on Timeline & State Over Time:** Models how data changes across commands and events, not static snapshots.
2. **Pure Deciders & Invariants:** Replaces vague service logic with pure functions `(Given State, Command) -> [New Events]`.
3. **Explicit Concurrency & Partitions:** Dynamic Consistency Boundaries (DCB) scope transactions via keys (`userId`, `window`) instead of global locks.
4. **Guaranteed CQRS:** Read models are deterministic projections from events, making caching and query optimization trivial to reason about.

---

## 2. The Interview Delivery Script

Never introduce it as an academic DSL.
Frame it naturally as a structured event model:

> *"Before drawing infrastructure boxes, I like to write a quick event model to nail down our state transitions, business invariants, concurrency boundaries, and read projections."*

---

## 3. Core Grammar: The 4 Primitives

Every system design problem decomposes into four fundamental building blocks.

### Primitive 1: Commands (Deciders / State Transitions)

A command expresses caller intent.
A pure decider queries past domain facts within a consistency boundary, checks invariants via guards, and commits zero or more new domain events.
Use `--[default]-->` for the final happy-path branch.

```text
// fragment: placeholders
Actor -> Command(Args) in Boundary(key)
on [Given Events(filter)]
from [Given ReadModels(key) as alias]
--[Guard1]--> [Events1]
--[default]--> [HappyPathEvents]
```

**Event Naming Rule:**

Events use this shape:

```text
{aggregate}[-fragments]*-{verb}
```

Examples:

- `payment-applied`
- `package-delivery-stalled`
- `request-logged`
- `rate-limit-reached`

**Guard Rules:**

- **Guard as Transition:** Put the predicate on the edge, not as a detached statement block (`--[count > limit]-->`).
- **Explicit Fallback:** Use `--[default]-->` for the final happy path.
  Never leave a branch implicit.
  A command with an `always` edge needs no default, because its `always` events are recorded when no guarded branch matches.
- **Branch Order:** Branches are tried in order, and the first one whose guard matches runs.
  A command block has at most one `--[default]-->`, and it is the last branch (`duplicate-default`, `default-not-last`).
  A guard is never empty (`empty-guard`), and one block never repeats a guard (`duplicate-guard`).
  Each block of a command written more than once is checked on its own, so each may end in its own default.
- **Multi-Condition Guards:** Use comma-separated conditions inside the guard: `--[count > limit, $tenant_id:xyz]-->`.
- **Short Form:** `-[guard]->` means exactly what `--[guard]-->` means, wherever a guard is written: `-[default]-> [account-created { email }]`.
  Open and close a guard with the same form; `--[guard]->` and `-[guard]-->` are errors.
- **Always:** `--[always]--> [events]` works like `finally`: its events are recorded in the same write as whichever branch runs, and also when no guarded branch matches.
  It is not a branch and not a guard, and the short form `-[always]->` works too.
  A command with an `always` edge needs no `default` (`missing-default` does not fire), and `-[default]-> []` stays legal.
  A command has at most one `always` edge, the edge cannot refuse, and a command cannot have an `always` edge alone.
  When the branch that runs refuses with `reject CODE`, nothing is recorded, including the `always` events.
  A branch that also lists an `always` event records it twice in one write, and `always-repeated` warns about it.
  Whether the `always` events can be recorded is read from the branches alone, never from the guards: they count beside any branch that does not refuse, and when the command has no default.
  `always` is a reserved guard word that stands alone in its guard, and it applies to commands, not policies.

```text
actor UnauthenticatedUser
boundary Navigator(key)
readmodel ShortUrls(key) = [short-url-created*(key)] => { target }

UnauthenticatedUser -> navigateTo(key) in Navigator(key)
  from [ShortUrls(key)]
  --[always]--> [navigation-attempted { key }]
  --[rateLimited]--> [navigation-blocked { key }]
  --[shortUrlExists]--> [navigation-succeeded { key }]
  --[default]--> [navigation-failed { key }]
```

**Example:**

```text
user -> makeRequest(resourceId)
  on [user-authenticated(userId), request-logged*(userId, window: 60s)]
  from [UserTierCache(userId) as tier]
  --[!canAccessResource]--> [
    request-failed { userId, resourceId, reason: "unauthorized" }
  ]
  --[count(request-logged) >= tier.limit]--> [
    rate-limit-reached { userId, resourceId, retryAfter: 60s }
  ]
  --[default]--> [
    request-logged {
      userId,
      resourceId,
      requestMinute: window.floor(clock.wall(), 60s),
      requestAt: clock.wall()
    }
  ]
```

#### Absence checks

A plain fact in `on [...]` is one written without `*`, such as `user-authenticated(userId)`.
The decision needs at least one matching event to have happened.
A `*` fact, such as `username-claimed*(username)`, reads every matching event, and it may read none.
A window narrows it: `request-logged*(userId, window: 60s)` reads only the last minute.
Only an event fact takes `*`: a read model in `from [...]` is current state, not an event stream, so `Rows*(id)` there is a parse error and `Rows(id)` is the fix.
To decide on something that may not have happened yet, read it as a `*` fact and branch on its count:

```text
actor User
boundary Username(username)

User -> claimUsername(username, userId) in Username(username)
  on [username-claimed*(username)]
  --[count(username-claimed) > 0]--> reject TAKEN
  --[default]--> [username-claimed { username, userId }]
```

The decision reads the events, not a read model, because a read model can lag behind them.
Marking a plain fact `@optional` does not make it absence-safe; `validate` warns and suggests the `*` form.
A guard that decides from a read model value alone, read without `@strong`, gets a `lagging-guard` warning, because two requests can both pass before the read model catches up.
If the read model is updated in the same write, declare it `@update(inline)`, or mark the read `@strong` (see [Update modes](#update-modes)).
A guard that also counts events the command reads, such as `count(request-logged) >= tier.limit`, uses the read model as reference data and stays quiet.
The check sees a read model only through its alias or name, so a guard written as a bare word such as `shortUrlExists` is not caught.

#### Tag queries

A fact in `on [...]` can read events by the tags their declaration states (see [Tags](#tags)).
Write each tag as `#name: value`, with no space after `#`, anywhere among the fact's arguments:

```eventline
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)

user -> swipeRight(swiperId, targetId)
  on [swiped-right*(#pair: sorted(swiperId, targetId)), swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[default]--> [swiped-right { swiperId, targetId }]
```

The `#` marks a tag, so a tag and a plain argument of the same name stay apart.
A value is one name or `sorted(name, name, ...)`, as on a declaration, and the tag name `window` is reserved.
Each fact is one query: an event matches it when it carries every tag the fact names.
The facts of one `on [...]` are separate queries of the same decision, and an event matches the decision when it matches any of them.
To query several event types, repeat the fact: `on [swiped-right*(#pair: p), swiped-left*(#pair: p)]`.
Plain arguments and `window:` may sit beside the tags and keep their meaning.
A tag query is written only in a command's `on [...]`; in a read model's sources or a `from [...]` it is a parse error.

`unknown-tag-query` warns when the event does not declare the queried tag, or is not declared at all.
`unsourced-tag-query` warns when a value reads a name the command does not have.
A query is computed before the decision reads anything, so only the command's parameters, its `in` boundary arguments and its `@dedupe` or `@correlate` keys count.
The board adds each queried tag to the decides-from arrow, such as `*, #swiper, window 1d, as today`.

#### Append conditions

A store keeps a decision consistent with its append condition: the write fails when an event matching the condition was appended after the decision read.
A command that states a tag query or `in Name(key)` has one by default, covering every fact in its `on [...]` and, with `in Name(key)`, the boundary's events for that key, which is an expected-version check on the stream.
A command that states neither has no append condition.
`@append(...)` narrows the condition to the items it names, and `@conflict(...)` says what the command does when its write fails:

```eventline
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)

user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)
  @accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]
```

When two people swipe on each other at the same moment, one write fails, retries, sees the other swipe, and records the match exactly once.
The swiper's swipes on other people do not make the write fail, because `today` is left out.

- `#name` selects every fact that queries that tag, so a tag shared by several facts covers all of them.
- A bare name is the command's boundary when it matches the boundary's name, else the fact with that alias, else every fact of that event.
- Naming the boundary covers its events for that key and the facts in `on [...]` of those events; a boundary's events are the ones the commands in it record.
- A condition names only what the command reads; to widen it, read the extra item in `on [...]`.
- `@conflict(retry=3)` re-runs the whole decision up to three times, and `@conflict(fail)` returns the conflict to the caller.
  Either annotation may be written without the other.
- A written `@append` also states the command's consistency scope.

`guard-outside-append` warns when a guard names, by alias or event name, a fact the condition leaves out, because two concurrent requests can both pass it.
When the overshoot is acceptable, say why with `@accept`, as above.
`unknown-append-item` is an error for a name that selects nothing or names an alias several facts share, for `@append` or `@conflict` on a command that reads nothing, and for `@conflict` on a command with no append condition.
The board notes a written condition on the command, such as `append #pair; retry 3`, and ends the decides-from label of each fact it leaves out with `not in append`.
The default condition is not drawn.

#### Responses

A command's write knows its result at once: which branch ran and which events it recorded.
`@returns(...)` says what the caller receives from it, so an app can show the result without waiting for a read model to catch up:

```eventline
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)
event pair-matched { swiperId, targetId }

user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right)
  @accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]
```

The swiper sees "It's a match" from the write itself.

- Alternatives are separated by ` | `, and the caller receives the first one the branch that ran recorded, so the match branch returns `Match` and the default branch returns `swiped-right`.
- When no guarded branch matches, the caller receives the first alternative the `always` edge recorded.
- An alternative is an event the command records, or a named shape built from one: `Match { swiperId, targetId } from pair-matched`.
- A shape takes its fields from the branch's first recording of the event, else from its `always` recording.
- A branch that records none of the alternatives returns nothing.
- A refusal returns its code, such as `DAILY_LIMIT`, and a write that fails on a conflict returns the conflict; neither is written in `@returns`.
- A refusal records nothing, so `always` events never count on a refusing branch.

`unknown-return` is an error for an alternative whose event that command line can never record, counting its `always` events beside a branch that does not refuse and when no guarded branch matches.
`unsourced-return-field` warns when a shape field is missing from the recording that builds it on a branch that returns it, or on the `always` edge when no guarded branch matches.
The board notes the response on the command, such as `returns Match | swiped-right`, and the `triggers` and `commands` listings gain a `returns` column when some command has one.

#### Read your own writes

A read model updated by a projector, after the write, can lag behind it, so a caller that writes and then reads may not see its own write.
`@position` on a command says its write returns the store's position, and `@awaits(...)` on a read model says a query may carry a position from the named commands and waits until the projection has reached it:

```eventline
actor user
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)
event pair-matched { swiperId, targetId }

user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right) @position
  @trigger(type=endpoint, name="SwipeApi", route="POST /swipes")
  @accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]

readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @query(returns=list)
  @awaits(swipeRight)
  @trigger(type=endpoint, name="MatchesApi", route="GET /matches")
```

The swiper gets the match and a position from `POST /swipes`, passes the position to `GET /matches`, and sees the match in the list.

- Every branch that records an event returns the position with its response, and so does the case where no guarded branch matches and the `always` edge records; a refusal, a branch that records nothing and a failed write return none.
- `@position` does not need `@returns`; without it the caller receives the position alone.
- `@awaits` names commands, separated by `,`, and a name covers every line of that command.
- How the position is encoded, how the caller passes it and how long a query waits are not modeled.

`@strong` on a read keeps meaning "current up to every write committed before the read", and only a read model updated inline, in the write's transaction, provides it.
A position wait does not: it makes the read current up to the caller's own write, not other callers' writes.
It is how a caller reads its own write from a read model updated after the write.

`unknown-await` is an error for an awaited name that is no command, or whose command does not state `@position` or can record nothing.
`unrelated-await` warns when the read model folds none of the events that command records, because the projection never moves for that write.
`inline-await` warns when the read model is declared `@update(inline)`, because it is already current when the write returns, so the wait waits for nothing; drop `@awaits`, or declare the read model `@update(async)`.
The board notes `+ position` on the command's response, such as `returns Match | swiped-right + position`, and `awaits swipeRight` on the read model; the `triggers` listing gains an `awaits` column when some read model has one.

#### Several routes to one event

A command often records the same event on more than one branch, such as `swiped-right` on the `liked(pairSwipes, targetId)` branch and on the default branch.
The board shows every route a command records the event on, so the event never looks narrower than the model states.
Under the command whose box the event hangs from, the event's condition lists the routes in order, joined by ` · `, with `default` last: `if liked(pairSwipes, targetId) · default`.
Another command that records the same event draws one arrow to it, labelled with its own routes the same way without `if`, such as `urgent · later · default`.
Routes are gathered for each command box, across every block and actor that shares it.
When `always` is among the routes the condition reads `always` alone, because the event is recorded whichever branch runs.
A long list stops after the last whole guard that fits and marks the cut with ` · …`, keeping `default` last: 60 characters on an event, 48 on an arrow.

---

### Primitive 2: Read models (Views / Projections)

A deterministic read model projected from domain events.
Annotated with storage engine, partition key, and cache TTL.
`view` is the short form of `readmodel` and means the same.

```text
// fragment: placeholders
readmodel ReadModelName(Key) = [Source Events(Key)] => { State Shape } @StorageAnnotation
```

**Example:**

```text
readmodel UserQuota(userId) = [user-authenticated(userId), request-logged*(userId)] => {
  tier,
  remainingRequests,
  resetsIn
} @cache(key="quota:{userId}", ttl=60s)
```

#### Update modes

A read model can say how it keeps up with its events.
`@update(inline)` means it is updated in the same transaction as the write that records any event it folds.
`@update(async)` means a projector updates it after the write commits, so it can lag its events.
With no `@update` the mode is not stated, and nothing below applies.

```eventline
system Shortener {
  region: eu, us
}
actor user
boundary ShortUrl(key)

user -> shorten(key, target) in ShortUrl(key)
  from [ShortUrls(key) @strong as existing]
  --[existing.target]--> reject TAKEN
  --[default]--> [short-url-created { key, target }]

user -> follow(key) in ShortUrl(key)
  --[default]--> [short-url-followed { key }]

readmodel ShortUrls(key) = [short-url-created*(key)] => { target } @update(inline)
readmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } @update(async)
```

Inline gives read-after-write consistency at the cost of slower writes; async keeps writes fast and lags.
What a read asks for, against the mode:

- `@strong` means the read must see every committed write; an inline read model provides that, and an async one does not.
- Waiting for a position the command returned gives read-your-own-writes, a separate and weaker guarantee that does not satisfy `@strong`.
- `@eventual` accepts any lag, so every mode provides it.
- `@fresh<10s>` accepts lag up to its bound; an async read model's lag is not modeled, so the bound is not checked.

An inline read model can only fold events recorded in its own store: its context, or the model outside any context.
An event recorded only in another context arrives later, and one nothing in the model records arrives from outside, so `inline-foreign-event` warns about either.
A command that reads an async read model with `@strong` gets a `strong-async-read` warning.
A guard that decides from an inline read model never gets `lagging-guard`, because the read model is current.
Inline means inline in the region of the write; another region sees the read model after replication.
The containers, data flow and deployment diagrams label a read model `inline` or `async projector`, and draw an inline read model fed by what records its events.
The `views` listing ends the read model's annotations with `update inline` or `update async`.

---

### Primitive 3: Policies (Reactors / Sagas / Automations)

An event-driven trigger.
When a domain event occurs, an asynchronous worker or service reacts by evaluating a guard and then emitting the next step in the event flow.

A policy may emit either a command or a domain event.
In most operational workflows, the policy resolves to a command, which then becomes the next decider input.

```text
// fragment: placeholders
event-name { payload }
--[Guard]--> Worker/Service -> NextCommand()
```

The DSL also supports explicit model and confidence semantics in event metadata:

```text
// fragment: placeholders
--[guard]--> [event-name { payload } @confidence(level="low", reason="stale_read")]
event-name { payload } --[scoreBy("model-v1", key) > 0.8]--> [next-event]
```

**Example:**

```text
rate-limit-reached { userId }
  --[violationsLastHour > 50]--> waf-bot -> applyTemporaryBan(userId, duration=15m)
```

**Reading through a read model.**
A policy can read a read model before it acts, and there are two ways to write that:

```text
readmodel OrdersToShip(cartId) = [order-placed*(cartId)] => { cartId }
order-placed from [OrdersToShip] -> fulfilment-worker -> shipOrder(cartId)
from [OrdersToShip] -> fulfilment-worker -> shipOrder(cartId)
```

- The first form starts on the event and then reads the read model.
  The event is the wake-up and the read model is what the worker looks at.
  The read model must be fed by that event, as `OrdersToShip` is fed by `order-placed`.
- The second form starts on the read model alone, meaning "whenever these read models change".
  Guards and every rule shape work as for other policies, such as `from [OrdersToShip] --[guard]--> worker -> command()`.
  A policy processes a list read model row by row, so its guards may read a field of one row, and `list-read-guard` does not check policies.
- The shorthand `order-placed { cartId } -> fulfilment-worker -> shipOrder(cartId)` is legal and valid.
  The automation reacts to the event, and the command it calls checks consistency against events.
  The board draws an arrow from the event straight into the processor.
- Event Modeling starts an automation from a to-do read model, so pending work is visible and resumable.
  `eventmodeling` reports the shorthand at info and `slicerm` at warn (rule `automation-reads-event`), and under those rule sets and `workshop` the board draws the implied to-do read model.
  The second form satisfies it, and so does the first when the read model it reads is fed by the trigger event.
- `readmodel from [...]` and `view from [...]` are parse errors, because `readmodel` and `view` declare read models.
  Write one of the forms above, or `every 1 hours from [...] -> ...` to read on a schedule.
  An event called `readmodel` or `view` still starts a policy in every other form, such as `readmodel { id } from [OrdersToShip] -> ...`, and `readmodel from [a] = ...` declares a read model named `from`.

---

### Primitive 4: Boundaries (DCB Sharding & Partitioning)

Defines the dynamic consistency boundary and partition strategy without rigid aggregate roots.
A command states the boundary it decides in with `in BoundaryName(key)` after its parameters, which is what lets tools bracket it on a diagram.
The binding gives one argument per key the boundary declares, in order, and each argument may be any expression, such as `in Order(orderId, tenant(id))`; a boundary declared with no keys, `boundary Global()`, is bound as `in Global()`.
`validate` warns (`boundary-arity`) when a binding has more or fewer arguments than the boundary declares keys; commas inside brackets or strings do not separate arguments, and argument names are not compared with key names.
In a dynamic consistency boundary there are no fixed streams: a decision's boundary is the query it reads, its event types and tags, checked when it writes by an append condition over that same query.
So a [tag query](#tag-queries) in `on [...]` is also a stated boundary, and `validate` accepts either.
A command may state both, and then reads the boundary's events and its tag queries.
The default [append condition](#append-conditions) checks the write against that same read, and `@append(...)` can narrow it.

The event model brackets the commands of one boundary together and labels the bracket with the binding they state, such as `Order(id)`.
When they bind it with different keys, such as `in Order(id)` and `in Order(otherId)`, the bracket is labelled `Order` and each command's second line ends with its own binding, such as `state change · in Order(otherId)`.
Keys are compared as written, with spaces collapsed, so `sorted(a,b)` and `sorted(a, b)` count as different.
A command name written in several blocks with different bindings lists each of them, joined by ` | `, and the list is cut at a whole binding with ` | …` past 60 characters.

```text
boundary BoundaryName(userId, window) @partition(shardKey="userId")
```

Boundary metadata can formalize time model, cost, and operations:

```text
boundary BoundaryName(userId, window)
  @partition(shardKey="userId")
  @time(window="fixed:1m", source="clock.wall", clockSkewBudget="<250ms")
  @cost(regions=3, shardFanout=100000, writeRpsPeak=50000)
  @ops(owner="team-name", slo="99.99%", alert="boundary-unavailable")
```

**Example:**

```text
boundary UserRateLimit(userId, currentMinute) @partition(shardKey="userId")
```

#### Split choice

`@split(refuse)` or `@split(accept)` states what writes in a boundary do while its regions cannot reach each other: refuse them to stay consistent, or accept them in each region and reconcile later.
This is the partition half of PACELC; the [consistency guide](./CONSISTENCY.md#pacelc) maps the rest.
A command with no boundary, which scopes by a tag query or `@append(...)`, states it on its own line instead.

```text
// fragment
boundary Username(username) @split(refuse)
user -> swipeRight(swiperId, targetId) @append(#pair) @split(accept)
```

A model without `@split` states no choice, and nothing about it changes.
The value appears as `split` in `parse -f json`, in a `split` column of the `boundaries` and `commands` listings, and at the end of the boundary's shard caption on the deployment diagram, such as "in 2 regions · refuses writes when cut off".

[`split-guard`](./RULES.md#split-guard) warns when a scope that accepts during a split runs in two or more regions and one of its commands rejects on history it reads, such as `reject TAKEN` from `count(username-claimed) > 0`, because each region can pass that check on its own.
The regions are `@cost(regions=n)` on the boundary, or on a command with no boundary, else every region of the system block.

These are parse errors:

- anything other than exactly `@split(refuse)` or `@split(accept)`, including a bare `@split`, `@split<accept>`, a key such as `@split(mode=accept)`, a quoted value or two values: `Write the split choice once as @split(refuse) or @split(accept)`
- `@split` written twice on one statement: the same message, followed by `; @split is written more than once`
- `@split` on a command that writes in a boundary: `Command "claimUsername" writes in boundary Username; state @split on boundary Username instead`

On a read model, an event or a policy, `@split` stays a free annotation that nothing reads.
`@replication(...)` is a free annotation too, which nothing checks, so state the partition choice with `@split`.

---

## 4. 1:1 Mapping to Event Modeling (`eventmodeling.org`)

This DSL completely covers all four canonical slice patterns from Event Modeling:

| Event Modeling Pattern       | Color Code                                        | DSL Representation                                | Architectural Role                                |
| :--------------------------- | :------------------------------------------------ | :------------------------------------------------ | :------------------------------------------------ |
| **State Change Slice** | Blue$\rightarrow$ Orange                        | `Actor -> Command() on [Events*] from [ReadModels] -> [Events]` | Authoritative write path & invariant enforcement  |
| **State View Slice**   | Orange$\rightarrow$ Green                       | `readmodel ReadModelName = [Events*] => { State } @cache` | Query optimization, caching, and read projections |
| **Automation Slice**   | Orange$\rightarrow$ Purple $\rightarrow$ Blue | `event --[Guard]--> worker -> Command()`        | Background sagas, event-driven workflows          |
| **Translation Slice**  | External$\leftrightarrow$ Domain                | `webhook -> adapter -> Command() -> [Event]`    | Inbound webhook ingest & outbound API push        |

---

## 5. The 4-Step Interview Transition Framework

```
[System Context] --> Step 0: Actors & External Dependencies
[Functional Reqs]  -->  Step 1: Commands & Events (Event Model)
[Scale Math / QPS] -->  Step 2: Tag Boundaries (DCB Partitioning)
[Latency Budgets]  -->  Step 3: Read Models & Storage Annotations (Hot Caches)
[Availability SLA] -->  Step 4: Policies & Sagas (Async Offloading)
```

---

## 6. Actors & System Context (Step 0)

Before modeling commands, declare your actors and system context.

**Actors** are the people, and the outside programs acting like people, that issue commands: `actor User { auth: session }`.
**Services** are components inside your own system that issue commands or run policies: `service Billing { kind: api }`.
**Workers** are the processors policies name, declared when the model has something to say about one: `worker notification-worker { concurrency: 4 }`; see [Workers](#workers).
A service's `kind` is one of the [service kinds](./ACTORS.md#syntax): `api`, `worker`, `scheduler` or `gateway`.
**Externals** are outside systems you depend on, or that push events into yours, listed in the `system` block's `external:` list.
See [Actor, service or external](./ACTORS.md#actor-service-or-external) for how to choose, and [Services](./ACTORS.md#services) for what declaring one changes.

**System Context** is the top-level block that names external dependencies, global SLAs, regions, and data classification.
See [SYSTEM-CONTEXT.md](./SYSTEM-CONTEXT.md).
The system block's `slo`, `region` and `data-classification` describe how the system is run rather than what it does.
Each will move to an extension once its replacement is published, and keeps working at least until 2.0.
The `deprecated-construct` rule says so under the eventmodeling profiles once that replacement exists; see [RULES.md](./RULES.md#deprecated-construct).

These declarations make the "who can do what" and "what happens if X fails" questions impossible to ignore.

---

## 7. DSL Validation Checklist

Use this quick pass before you call a model complete.

1. Event naming: every event matches `{aggregate}[-fragments]*-{verb}`.
2. Command inputs: `on [...]` includes only event facts.
3. Read dependencies: `from [...]` includes only read model facts.
4. Freshness: each critical `from [...]` read has explicit freshness/consistency intent.
5. Confidence: fallback or stale-driven outputs encode confidence metadata (`@confidence(...)`).
6. Model guards: scored decisions reference explicit model/version (`scoreBy("model", ...)`).
7. Guards: all branches use `--[guard]-->` (or its short form `-[guard]->`) and include `--[default]-->` when needed.
8. Projection sources: read models are projected from events, not from other read models.
9. Boundary clarity: each hot-path command states its partition key and consistency boundary with `in BoundaryName(key)`.
10. Policy coverage: failure/abuse/failover reactions are expressed as policies.
11. Time semantics: window terms (`currentMinute`, `clock.wall()`, `window.end(...)`) are defined.
12. Cost and ops: capacity, replication risk, owners, alerts, and runbook hooks are called out.

---

## 8. Normative Extension Grammar

Use this section as parser-level reference for extension syntax.

```plaintext
// Core
command = actor "->" verb "(" params ")"
          [ "in" boundary_name "(" [ key_arg { "," key_arg } ] ")" ]   // one key_arg, any expression, per declared key
          [ append ] [ conflict ] [ returns ] [ position ]
          [ annotations ]
          [ "on" "[" event_facts "]" ]
          [ "from" "[" read_model_facts "]" ]
          branch+

params = param { "," param }
param  = name [ "?" ] [ ":" type ]

branch = ( "--[" guard "]-->" | "-[" guard "]->" ) ( "[" emitted_events "]" | "reject" CODE )

named_policy      = "policy" PolicyName "=" policy
boundary          = "boundary" boundary_name "(" [ key { "," key } ] ")" [ annotations ]
event_declaration = "event" event_name [ "{" fields "}" [ tags ] ] [ annotations ]
actor             = "actor" Name [ "{" attributes "}" ] [ annotations ]
service           = "service" Name [ "{" attributes "}" ] [ annotations ]
worker            = "worker" worker_name [ "{" attributes "}" ] [ annotations ]   // worker_name on the same line as "worker"
extension_block   = "extension" namespace "{" text "}"   // top level only; "extension", namespace and "{" on one line; only braces end the text
context           = "context" Name [ annotations ] "{" { attribute_line | statement } "}"
read_model_start  = "from" "[" read_model_facts "]" [ annotations ] rule+
id                = "@id(" id_value ")"   // id_value: a lowercase letter, then lowercase letters, digits and -, at most 64 characters
tags              = "@tags(" tag { "," tag } ")"
tag               = tag_name [ ":" ( field | "sorted(" field "," field { "," field } ")" ) ]

event_fact = event_name "(" fact_args ")"
           | event_name "*" "(" fact_args ")"
fact_args  = fact_arg { "," fact_arg }
fact_arg   = param | tag_query
tag_query  = "#" tag_name ":" ( field | "sorted(" field "," field { "," field } ")" )

append   = "@append(" append_item { "," append_item } ")"
append_item = "#" tag_name | alias | event_name | boundary_name
conflict = "@conflict(retry=" positive_integer ")" | "@conflict(fail)"
returns  = "@returns(" response { "|" response } ")"
response = event_name | shape_name "{" field { "," field } "}" "from" event_name
position = "@position"
awaits   = "@awaits(" command_name { "," command_name } ")"   // on a read model
split    = "@split(" ( "refuse" | "accept" ) ")"   // on a boundary, or a command with no boundary

read_model_fact = read_model_name "(" params ")"
          [ freshness ]
          [ "as" alias ]

freshness = "@fresh<" duration ">"
          | "@eventual"
          | "@strong"

read_model = ( "readmodel" | "view" ) name "(" params ")" "=" "[" event_facts "]" "=>" "{" fields "}"
             [ update ] [ annotations ]
update     = "@update(" ( "inline" | "async" ) ")"

// Extension metadata
event_emission = event_name "{" fields "}" [ confidence ]

confidence = "@confidence(" confidence_fields ")"
confidence_fields = "level=\"" ("high"|"medium"|"low") "\""
                    [ ",reason=\"" text "\"" ]
                    [ ",asOf=" ( expression | "\"" text "\"" ) ]
// asOf takes any expression up to the next top-level comma or closing parenthesis, or quoted text.

time_annotation = "@time(" time_fields ")"
time_fields = "window=\"" text "\""
              ",source=\"" ("clock.wall"|"clock.event"|"clock.ingest") "\""
              [ ",clockSkewBudget=\"" duration "\"" ]

cost_annotation = "@cost(" key_values ")"
ops_annotation  = "@ops(" key_values ")"

namespaced_annotation = "@" namespace "." Name [ "(" raw_text ")" ]   // namespace: [a-z][a-z0-9-]*, not "eventline"

// Comments
line_comment  = "//" { any character but a line break }
block_comment = "/*" { any character } "*/"    (no nesting: the first "*/" closes)
```

Normative rules:

1. `on [...]` MUST contain only event facts.
2. `from [...]` MUST contain only read model facts.
3. Event names MUST match `{aggregate}[-fragments]*-{verb}`.
4. `@confidence(...)` MUST be attached to an event where it is recorded, in a command branch, a policy rule or an always edge; it MUST NOT be written on a command, a boundary, a read model, a policy or an event declaration.
5. `@time(...)` SHOULD be declared on a boundary when a windowed guard exists.
6. If a fallback path uses stale reads, emitted events SHOULD include `@confidence(...)`.
7. `@cost(...)` and `@ops(...)` MAY appear on boundaries, read models, and policies.

---

## 9. Contexts, Refusals, Timers, Notes and Types

These constructs are all optional.
A model without them still parses and means what it did before.

### Contexts

```text
boundary Invoice(invoiceId)

context Billing {
  description: Invoices and refunds
  role: core
  publishes: invoice-opened, invoice-refunded

  user -> openInvoice(amount: number) in Invoice(invoiceId)
    --[default]--> [invoice-opened { invoiceId, amount }]
}
```

A context groups statements into a bounded context with its own language and rules.
Its attributes are `description`, `role` (`core` or `adapter`) and `publishes`, the events other contexts may rely on.
Any other `key: value` line is kept as an attribute, for example `infrastructure: Postgres`.
The `system` block stays outside any context.

A context is not a boundary.
A boundary (section 3) is a consistency scope: the key a decision reads and writes by.
One boundary, such as `Slice(sliceId)`, can be touched by commands in several contexts, and one context usually uses several boundaries.

#### Names in a context

Read models, commands, boundaries and named policies belong to their context, or to the top level when they are outside any context.
Two contexts may each define a `ShortUrls` read model; they are two read models.
Inside one context, or at the top level, a read model, boundary or named policy is defined once, and a second definition is a parse error that names the first one's line, such as `read model ShortUrls is defined twice in Navigation (first on line 12); a read model is defined once in its context`.
A command still takes several blocks, which together are one command (see [Strings, comments and repeated blocks](#strings-comments-and-repeated-blocks)).
Events are not scoped: an event name means one event across the model.

A bare name in a reference means the element of the same context, then the one at the top level, then the one other context that defines it.
`Context.Name` names another context's element, with no spaces around the dot, wherever a read model, command, boundary or named policy is referenced: `from [...]`, `in Boundary(...)`, a policy rule's command, `@awaits(...)`, `@append(...)` and a flow step.
A definition stays bare: `readmodel Shop.Orders` is a parse error.

```text
context Management {
  readmodel ShortUrls(slug) = [url-created*(slug)] => { slug, target }
}

context Navigation {
  readmodel ShortUrls(slug) = [url-visited*(slug)] => { slug, target }
  ShortUrlUser -> navigateTo(slug) from [ShortUrls(slug)]
    --[default]--> [url-visited { slug }]
  ShortUrlUser -> audit(slug) from [Management.ShortUrls(slug)]
    --[default]--> [url-audited { slug }]
}
```

`validate` reports a bare name that two other contexts define and the reference's own scope does not (`ambiguous-name`), and a `Context.Name` whose context the model lacks (`unknown-context`).
In the `eventmodeling` profile it notes a command or policy that reads another context's read model (`cross-context-read`), because contexts usually share published events rather than read models.

Diagrams name an element by its name when only one scope defines it, and as `Context.Name` otherwise, in box ids and labels, such as `view:Navigation.ShortUrls`.
An element at the top level keeps its bare name.
A reference that is ambiguous draws no arrow; one that names nothing draws the "not declared" box, as before.
`parse -f json` keeps every name as written.

`eventline-axi validate` warns when a context reads an event that another context emits but does not list in `publishes`.
`eventline-axi diagram contextmap` draws the contexts and the events that cross between them.

### Refusals

```text
user -> signUp(email: text)
  --[an account with this email exists]--> reject EMAIL_TAKEN
  --[default]--> [account-created { email }]
```

`reject CODE` refuses the command and records nothing.
The board writes each code under its command box with the guards that produce it, such as `rejects EMAIL_TAKEN if an account with this em…`, one line per code.
A code produced by several guards lists them joined by ` · `, with `default` last; each guard is cut at 24 characters, and ` · …` marks guards left out of a long line.
Mermaid and DOT add the same lines to the command's label, after its sub-label, and never draw a refusal as a node.
The other notes under a command or read model box, such as `checks ...`, `returns ...` or `awaits ...`, travel to Mermaid and DOT the same way, in the board's order.
`@note("...")` text is not one of them: the board shows it only as a tooltip, so Mermaid and DOT leave it out.
The guard text is the reason in plain words, and the code is stable and written in capitals.
A refusal is not an event, so it never appears in the event list.
If a refusal should be remembered as a fact, for example for an audit trail, emit an event instead.
`validate` points out events named `...-rejected` so you can choose on purpose.

### Timers

```text
every 5 minutes
  from [StaleLeases(sessionId)]
  -> lease-sweeper -> releaseLeases(sessionId)

cron "0 * * * *"
  -> hourly-report -> buildReport()
```

A policy can start on a schedule instead of an event, with `every N seconds|minutes|hours|days` or `cron "..."`.
A cron expression has the five standard fields, each a `*`, a number, a range such as `0-6`, a step such as `*/15` or `10-20/5`, or a comma list of these.
A range runs from low to high, so `20-10` is reported, because there is no wraparound.
Any policy can read read models first with `from [...]`, using the same facts and freshness as a command.

### Named policies

```eventline
policy NotifyLiker = tweet-liked { tweetId, userId }
  -[userId != ownerId]-> notification-worker -> sendLikeNotification(tweetId, userId)
  -[default]-> audit-worker -> recordLike(tweetId)

readmodel OrdersToShip(cartId) = [order-placed*(cartId)] => { cartId }
policy ShipOrders = from [OrdersToShip] -> fulfilment-worker -> shipOrder(cartId)
policy NightlyReport = every 1 days -> reporter -> buildReport()
```

`policy Name =` gives a policy a name.
What follows the `=` is any policy: one that starts on an event, on a timer or on `from [...]`.
The name is written like a read model name, such as `NotifyLiker`.
It is unique in its context, or at the top level, and may not be the name of a command or read model of that scope, or of any event.
A repeated name in one scope is a parse error; two contexts may each name a policy `Notify`, and `deps <file> Billing.Notify` picks one (see [Names in a context](#names-in-a-context)).

The board draws a named policy as one processor, labelled with its name and listing its workers under it.
Each rule's result hangs off that one box, labelled with the rule's own guard.
An unnamed policy is drawn as before, with one processor per worker.
`eventline-axi policies` shows the name, and findings about the policy call it `policy NotifyLiker`.

Only `policy` followed by a name and `=` is a named policy.
`policy -> cmd(...)` is still an actor called `policy`, and `policy { ... } -> ...` is still a policy on an event named `policy`.

### Flows

```eventline
actor Customer

context Shop {
  Customer -> checkout(cartId)
    --[default]--> [order-placed { cartId }]

  readmodel OrdersToCharge(cartId) = [order-placed*(cartId)] => { cartId }
}

context Billing {
  policy ChargeOrders = from [OrdersToCharge] -> payments -> chargeCard(cartId)

  payments -> chargeCard(cartId)
    --[default]--> [card-charged { cartId }]

  card-charged { cartId } -> mailer -> sendReceipt(cartId)
}

flow PlaceOrder "A customer buys what is in their cart" {
  checkout, ChargeOrders, chargeCard, sendReceipt,
}
```

A flow names a series of steps that together make one complete idea, such as placing an order, across contexts and files.
`flow Name` starts it, an optional string describes it, and the steps follow in `{ ... }`, separated by commas, on one line or several, with an optional comma after the last.
The name follows the rule for policy names, and a flow name is declared once across the model.
A flow goes at the top level, outside any context, because it crosses them; a flow inside a context, or one with no steps, is a parse error.

Each step names a command, a read model or a named policy, wherever it is defined: in any context, in any file of a folder model.
A step resolves as a reference at the top level does: the top-level element, else the one context that defines the name; `Shop.checkout` names the one in `Shop`.
A command a policy runs but no statement writes, such as `sendReceipt` above, counts as a command in that policy's context.
A step that names nothing, names a context the model lacks, or names more than one element, such as a command and a read model with one name, or one name in two contexts, is reported as `flow-step`.
A flow is one path; an alternative, such as a payment that fails, is a flow of its own, and two flows may share their first steps.

`validate` checks that each step leads to the next one through an event or a policy, and reports a gap as `flow-gap`, such as `flow PlaceOrder: nothing connects checkout to chargeCard`:

- a command or policy leads to the next step through an event it records that the next step reads with `on [...]`, folds as a read model, or starts on as a policy;
- it also leads through a read model that event feeds, when the next step reads that read model with `from [...]`;
- it leads to a command that a policy reacting to it runs, as `ChargeOrders` runs `chargeCard`;
- a read model leads to a command or policy that reads it, and a policy leads to the command it runs.

When nothing in the model leads to the next step at all, the finding says `nothing triggers` it instead.
A connection counts whether or not a context publishes the event; that is the job of the check on `publishes`.

`eventline-axi diagram flow` draws each flow as a row of its steps, with their contexts, and an arrow labelled with what connects two steps; where nothing does, it draws no arrow.
`parse` lists the flows, and the playground highlights a flow's steps on the event model board when you pick it.

Only `flow` followed by a name other than `from` on the same line is a flow.
`flow -> worker -> command()`, `flow { id } -> ...` and `flow from [View] -> ...` keep their old meaning, a policy on an event named `flow`.

### Workers

```eventline
worker notification-worker { concurrency: 4, runtime: lambda } @note("sends receipts and emails")

invoice-paid { invoiceId } -> notification-worker -> sendReceipt(invoiceId)
```

`worker Name` declares a worker, the processor a policy names after its trigger, so the model can say things about it.
The `{ key: value, ... }` block and the annotations after it are optional, so `worker notification-worker` alone is valid.
Attributes are free key-value pairs, as on actors and services; eventline keeps them and does not interpret them.
`@note("...")` fills the worker's notes, and `@accept(rule=..., reason=...)` accepts a finding about it.
A worker declared inside a context belongs to that context.
A worker is declared once across the model; declaring one name twice is a parse error.

Declaring workers is optional, and a policy that runs an undeclared worker works as before.
A declaration changes four things:

- `parse -f json` lists it in `workers`, with `name`, `attributes`, `notes`, `line`, and `annotations`, `context` and `id` when written; a model that declares no worker has no `workers` key.
- `eventline-axi actors` prints a `workers` table after the actors.
- The event model board draws it even when no policy runs it: as a processor box labelled `worker`, after the last column, with its notes as a tooltip, hidden with the other [loose ends](./ARCHITECTURE.md#the-board) when those are hidden.
  A worker that a policy runs keeps the box it has without a declaration.
- Three checks read it: `worker-kind-conflict` when the name is also an actor or service, `worker-unused` when no policy runs it, and, with `--profile eventmodeling`, `worker-undeclared` for a policy that runs a worker the model does not declare, when it declares at least one; see the [rules reference](./RULES.md).

Worker names in policies match a declaration exactly; only `worker-kind-conflict` compares names without regard to case.
A policy that runs a declared service, such as `mailer` under `service Mailer`, counts as running a declared worker.
Write `service Mailer { kind: worker }` when the worker is a component of its own that the containers and deployment diagrams should show, and `worker mailer` when it is a processor name with facts about it; see [Services](./ACTORS.md#services).

Only `worker` followed by a name on the same line is a declaration.
These keep their old meaning, a policy on an event named `worker`:

| Text | Meaning |
|---|---|
| `worker -> x -> cmd()` | a policy on an event called `worker` |
| `worker { a } -> x -> cmd(a)` | the same, with a payload |
| `worker @planned -> x -> cmd()` or `worker --[g]--> [y-done]` | a policy on an event called `worker` |
| `worker from [View] -> x -> cmd()` | a policy on `worker` reading a read model |
| `worker notification-worker` | a worker declaration |

### Predefined events

```eventline
event item-added { cartId, sku, addedAt }
event cart-abandoned

user -> addItem(cartId, sku)
  --[default]--> [item-added { cartId, sku, addedAt: clock.wall() }]
```

`event name { fields }` writes an event down before anything records it.
The field list is optional, and is written like a recorded event's payload; a declared `name: expression` counts as the field `name`.
An event is declared once in the whole model, and a second declaration, in any context, is a parse error.
Inside a `context` the event belongs to that context while nothing records it.

A declared event stays off the board until something uses it.
Used means something records it, checks it with `on [...]`, folds it in a read model, or starts an automation from it.
Scenario steps and annotations do not count.
In the model above, `cart-abandoned` is not drawn, and `validate --profile workshop` or `eventmodeling` notes it as `event-declared-unused`.

A used event that nothing records is either declared or assumed.
A command that checks a declared one says `checks cart-abandoned (declared)` instead of `(assumed)`.
Where the board draws such an event, as the event that starts a policy, a declared one is filled with a dashed outline and marked `declared` instead of `assumed`, or `declared · Shop` when it is declared inside `context Shop`.
A read model fed by one says `from cart-abandoned (declared)`.
`eventline-axi events` lists declared events and says which are not used and which are not recorded.

A field list is the event's contract.
It is the event's known payload, together with any field a recording computes: `unsourced-view-field` checks the read models that fold the event against it, and `unsourced-event-field` takes it as what an `on [...]` fact carries.
With `--profile eventmodeling` or `slicerm`, and as info with `workshop`, `event-contract-mismatch` checks each command branch and policy rule that records the event, at its own line.
It warns about a plain field the declaration lacks and a declared field the recording does not carry.

A computed field, such as `addedAt: clock.wall()` above, supplies the declared field of the same name.
Computed fields the declaration does not list are allowed, and a read model or an `on [...]` fact may use them.

A declaration with no field list, such as `event cart-abandoned`, has no contract, and no recording is checked against it.
A recording written with no payload, such as `[item-added]`, is not checked either.

Only `event` followed by an event name is a declaration.
`event { id } -> worker -> go(id)` is still a policy on an event named `event`.

#### Tags

In a dynamic consistency boundary store an event belongs to no single stream.
It carries tags, and each decision reads the tags it needs.
A declaration states its tags with `@tags(...)` after its field list, on the same line or the next one:

```eventline
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)

user -> swipeRight(swiperId, targetId)
  --[default]--> [swiped-right { swiperId, targetId }]
```

One `swiped-right` matters to two decisions: the pair's swipes decide a match, and the swiper's swipes count toward a daily limit.
Each tag is `name: value`, and a bare name such as `@tags(swiperId)` means `swiperId: swiperId`, so a tag may share a field's name.
A tag name is letters, digits and `_`, is named once per event, and may not be `window`, which a fact uses for its time window.
A value is one field, or `sorted(field, field, ...)` of two or more fields, which gives the same value whatever the order of its fields.
Any other value, an empty `@tags()`, a second `@tags` and tags on a declaration with no field list are parse errors.

A tag value may read only the fields the declaration lists, and `unsourced-tag-value` warns about any other name.
Tags are read only from the declaration: `@tags` written where an event is recorded still parses, and `tags-on-recording` warns that it belongs on the declaration.
`eventline-axi events` and `eventline-axi parse` show the tags when a model has any.
A command reads events by tag with a [tag query](#tag-queries); the board shows the queried tags on its decides-from arrows and does not draw a declaration's tags.

### Triggers

```text
auditor -> failAudit(auditId: id)
  @trigger(type=ui, name="AuditingScreen", part="Fail button", route="POST /audits/{id}/fail")
  on [audit-started]
  --[default]--> [audit-failed]

translation-engine -> submitTranslation(text: text)
  @trigger(type=endpoint, name="Translation API", route="PUT /translations/{id}")
  --[default]--> [translation-submitted]
```

`@trigger(...)` says what an actor uses to reach a command, or where a read model is read.
The actor is the one who uses it, and the trigger is the thing used.

| Key | Meaning |
| :--- | :--- |
| `type` | `ui`, `endpoint`, `cli` or `agent` |
| `name` | The screen, API, command line tool or agent, such as `AuditingScreen` |
| `part` | Optional. The part of it: a button, a toggled read model, a permission-filtered read model |
| `route` | Optional, `ui` and `endpoint` only. `METHOD /path` that this use calls |

A command or read model can have several `@trigger` annotations.
Two commands can use the same screen with different parts and routes, because a route belongs to the use and not to the screen.
A job that starts on a schedule is not a trigger.
Write it as a timer policy.

`@trigger(type=ui, ...)` and `@trigger(route=...)` describe how a system is shown and served rather than what it does.
Each will move to an extension once its replacement is published, and keeps working at least until 2.0.

`eventline-axi triggers <file>` lists every trigger, its part and route, who uses it and what it reaches.
The board writes the trigger on the arrow from the actor to the command, and under a read model that is read through one.
`validate` warns about an unknown `type`, a missing `name`, a route that is not `METHOD /path`, and a route on a `cli` or `agent` trigger.
It adds an info note for a command with no trigger once any other command has one.

### Notes and annotations

```text
user -> postTweet(content: text) @note("the retry is safe because the id is a client token") @planned
  --[default]--> [tweet-created { tweetId, content }]
```

`@note("...")` attaches free text to a command, read model, policy, boundary, actor, service, worker or context.
Use it for what the notation does not model, such as which screen or endpoint starts a command.
`@append(...)` and `@conflict(...)` on a command state its append condition and what it does on a conflict; see [Append conditions](#append-conditions).
`@returns(...)` on a command says what its caller receives; see [Responses](#responses).
`@update(inline)` or `@update(async)` on a read model says how it keeps up with its events; see [Update modes](#update-modes).
`@position` on a command and `@awaits(...)` on a read model describe read-your-own-writes; see [Read your own writes](#read-your-own-writes).
`@split(refuse)` or `@split(accept)` on a boundary, or on a command with no boundary, says what its writes do when regions lose contact; see [Split choice](#split-choice).
Notes can repeat, and diagrams show them as tooltips.
Other useful annotations on commands, read models and policies are `@planned` for decided but not built, `@slice("name")` and `@story("...")` for tools that track slices, and `@state(...)` for state-backed work.
A slice has one command, which can record several events, and one read model it defines.
A slice may read any number of read models that other slices define.
`validate --profile eventmodeling` hints when one `@slice` name holds several read models, and warns when it holds several commands; the [rules reference](./RULES.md) explains each.

eventline knows these annotations: `@accept`, `@append`, `@awaits`, `@bergcache`, `@cache`, `@confidence`, `@conflict`, `@correlate`, `@cost`, `@dedupe`, `@description`, `@eventual`, `@fresh`, `@hotspot`, `@id`, `@leader`, `@link`, `@note`, `@ops`, `@optional`, `@partition`, `@planned`, `@position`, `@projection`, `@query`, `@replication`, `@returns`, `@slice`, `@slo`, `@source`, `@split`, `@state`, `@story`, `@strong`, `@tags`, `@time`, `@trigger` and `@update`.
The library exports the list as `ANNOTATIONS`.
Some of them, such as `@cost`, `@ops`, `@replication` and `@leader`, are free annotations that nothing checks.
Any other name on an element is kept and draws an [`unknown-annotation`](./RULES.md#unknown-annotation) warning with the nearest known name, so a typo such as `@slcie` does not pass silently.
The warning does not fail `validate`.

### Namespaced annotations

```text
boundary Tweet(tweetId)

user -> postTweet(text) in Tweet(tweetId) @id(post-tweet) @arch.op(rps=2000, p99=100ms)
  --[default]--> [tweet-posted { tweetId, text }]
```

A tool attaches its own facts to an element with a namespaced annotation, `@<namespace>.<name>`, optionally followed by `( ... )`.
The namespace is the tool's, written like an id: lowercase letters, digits and `-`, starting with a letter.
`eventline` is reserved, so `@eventline.slice` is a parse error: eventline's own annotations have no namespace.

A namespaced annotation goes wherever an element takes annotations: a command, read model, boundary, policy, event declaration, actor, service, context or worker.
On an event in a list, such as `on [cart-opened @arch.y]` or `[item-added { id } @arch.y]`, it is a parse error, because a tool keys its facts by element.

eventline does not read the value.
It keeps the text between the parentheses exactly as written, comments and spacing included; the value only has to balance its brackets and quotes.
`parse -f json` lists the element's namespaced annotations in written order, beside its `annotations`, which never hold them:

```text
"namespaced": [{ "namespace": "arch", "name": "op", "raw": "rps=2000, p99=100ms", "line": 3 }]
```

`raw` is `null` for a bare `@arch.flag`.
An event declaration's list is at `events[].declared.namespaced`.

An extension built on `@productline/kernel` checks its own namespace when it is loaded with `check(model, { extensions: [arch] })`, or on the command line with `--extension` (see [EVENTLINE-AXI.md](../EVENTLINE-AXI.md#extensions-and-sidecars)).
An annotation the extension does not declare, or one on an element kind it does not allow, is an error, and the extension reports errors in the value.
The browser playground loads no extension.
A namespace that no loaded extension checks draws one [`unchecked-namespace`](./RULES.md#unchecked-namespace) note, such as `not checked: arch (3 annotations); load the arch extension to check them`.
Extension blocks of that namespace count in the same note, as in `not checked: arch (3 annotations, 1 block)`.

### Extension blocks

```text
boundary Tweet(tweetId)

user -> postTweet(text) in Tweet(tweetId) @id(post-tweet)
  --[default]--> [tweet-posted { tweetId, text }]

extension arch {
  // one deployable unit for the social features
  unit Social { services: TweetFeed, UserTimeline }
}
```

A fact that spans elements, such as which services deploy together, goes in an extension block: `extension <namespace> {`, the tool's own text, and `}`.
The namespace is written like a namespaced annotation's, and `extension eventline` is a parse error, since eventline's own statements need no block.
A block goes at the top level of a model file; inside a context it is a parse error.
`extension`, the namespace and `{` go on one line, with only spaces or tabs between them; anywhere else `extension` is an ordinary name, so `extension -> w -> go()` is still a policy on an event called `extension`.
A model may hold several blocks, for one namespace or several.

eventline does not read the text inside a block; the tool that owns the namespace does.
eventline only finds where the block ends: at the `}` that matches its `{`, counting only `{` and `}`.

- A `(`, `)`, `[` or `]` in the text never ends the block, so `note see 1) here` is safe; the tool reports brackets its own syntax needs balanced.
- A `{` or `}` inside a quoted string, a `//` comment or a block comment does not count.
- Comments open as they do inside any brackets: at the start of a line or after a space, `(`, `{`, `[` or `,`, so in `link http://x/}` the `}` closes the block.
- An odd `"` starts a string that runs on, so the block is reported as `Unclosed "{"` at its opening line.

`parse -f json` lists the blocks in written order, with the text between the braces exactly as written, comments and spacing included:

```text
"extensionBlocks": [{ "namespace": "arch", "text": "\n  // one deployable unit ...\n", "line": 6, "endLine": 9 }]
```

The key appears only when a model has a block, and the diagrams ignore blocks.
An extension built on `@productline/kernel` reads its blocks when it is loaded with `check(model, { extensions: [arch] })` or `--extension`.
A namespace's text can also live in a sidecar file beside the model, such as `shop.arch`, which the command line reads when the extension is loaded.
Its errors are reported at the line inside the block, and a block the extension cannot take at all, because it has no block parser or its parser fails, is one error at the block's line.
The playground highlights the lines inside a block as eventline text.

### Stable ids

```text
context Billing @id(billing) {
  boundary Invoice(invoiceId) @id(invoice)

  Customer -> payInvoice(invoiceId) in Invoice(invoiceId) @id(pay-invoice)
    --[default]--> [invoice-paid { invoiceId }]
}

actor Customer { auth: session } @id(customer)
service Stripe @id(stripe)

event invoice-paid { invoiceId, amount } @id(invoice-paid)

view OpenInvoices(accountId) = [invoice-paid] => { invoiceId } @id(open-invoices)

policy NotifyOnPayment = invoice-paid @id(notify-on-payment)
  -> notification-worker -> sendReceipt(invoiceId)

from [OpenInvoices] @id(chase-open-invoices) -> reminder-worker -> sendReminder(invoiceId)
```

`@id(...)` gives an element a stable id, so a tool that keeps data about the element, such as diagram positions, review comments or generated code, can find it again after a rename.
The id belongs to the element and the name stays the human label: renaming changes the name and keeps the id.

| Element | Where `@id` goes | In `parse -f json` |
|---|---|---|
| Command | `actor -> name(params) [in Boundary(args)] @id(x)` | `commands[].id` |
| Read model | `view Name(params) = [...] => { shape } @id(x)` | `views[].id` |
| Boundary | `boundary Name(params) @id(x)` | `boundaries[].id` |
| Policy on an event or a timer | `<trigger> @id(x) -> ...` | `policies[].id` |
| Policy that starts from read models | `from [ReadModel] @id(x) -> ...` | `policies[].id` |
| Event declaration | `event name [{ fields }] @id(x)` | `events[].declared.id` |
| Actor, service | `actor Name [{ attrs }] @id(x)` | `actors[].id`, `services[].id` |
| Worker | `worker Name [{ attrs }] @id(x)` | `workers[].id` |
| Context | `context Name @id(x) { ... }` | `contexts[].id` |

Annotations follow an element's header, including its `{ ... }` block, except on a context, whose annotations go between its name and `{`.
A named policy takes `@id` in the same place: `policy P = <trigger> @id(x) -> ...`.

An id is a lowercase letter followed by lowercase letters, digits and `-`, at most 64 characters, such as `pay-invoice`.
It is unique across the whole model, not per kind, so an id never names two things.
Never change an id once other tools may have used it, and never reuse a deleted element's id.
Ids are optional: an element without one is identified by its name, as before, and has no `id` field.

Some elements are written in several places, and the id belongs to the element, not to the block:

- A command written in several blocks, by one actor or several, is one command; the same name in two contexts is two commands.
- A boundary or read model is defined once in its context, or outside any context, so it is never written twice.
- A context written again under the same name is the same context.
- An actor or service declared twice under one name, matched without regard to case, is one element.
- A worker is declared once, so each worker declaration is one element.
- Every policy statement is its own element, named or not.
- An event is identified by its declaration.

Blocks of one element may each write the same `@id`, or only one of them may; `validate` reports two different ids on one element (`id-conflict`) and one id on two elements (`duplicate-id`).
With `--profile eventmodeling`, `id-coverage` counts the elements of a kind without an id once some element of that kind has one.

An `id:` attribute on an actor or service, or an `id:` line in a context, is an ordinary attribute, not an id.
`@id` on an emission, on a fact in `on [...]` or `from [...]`, on a name in a read model's source list or on an event in a scenario step is a parse error, because an element's id goes where the element is declared.
An id is not a diagram box id such as `cmd:postTweet` or `pol:mailer`, and diagrams keep keying boxes by name.

### Types

Parameters take an optional type: `signUp(name: text, age?: number, tags: list[text])`.
A type is free text.
The usual choices are `text`, `number`, `id`, `datetime`, `yesno`, `list[T]` and a name you define.

### Event naming

`event-naming: kebab | pascal | none` in the `system` block sets what `validate` expects.
`kebab` is the default and means `{aggregate}-{verb}`.
`pascal` accepts `AccountCreated`.
`none` turns the check off.

### Translation source

```text
carrier -> acceptShipment(shipmentId: id) @source(system="Carrier", version="v2")
  --[default]--> [shipment-accepted]
```

`@source(system, version)` on a command says which outside system, and which version of its contract, the command translates from.
The actor is the translator, declared in `system { external: carrier (translator) }`.
`validate` warns when `system` is missing.

### Reading a read model

```text
readmodel OpenInvoices(accountId: id) = [invoice-opened*(accountId)] => { invoiceId: id } @query(returns=list, spec="the open invoices of an account")
readmodel Totals(accountId: id) = [invoice-opened*(accountId)] => { sum: number } @projection
```

`@query(returns, spec)` says how a read model is read: `returns` is `one`, `list` or `page`, and `spec` is a line of plain words.
`@projection` marks a read model that other parts of the model read and no screen ever shows.
`validate` warns when a `@projection` read model has a `@trigger`, or a `@query` has another `returns` value.
A command guard that reads a field of a `list` or `page` read, such as `m.targetId` with `from [Matches(swiperId) as m]`, gets a `list-read-guard` warning, because one key finds a set of rows and the guard treats it as one record.
Ask about the whole set with `count(m)`, read a `returns=one` read model keyed by both values, or decide from the events; a read model with no `@query` is not checked.

A read that can find nothing the first time is marked `@optional`, as in `from [Existing(id) @optional]`.
A duplicate check should read the events instead; see [Absence checks](#absence-checks).
`@optional` only belongs in `from`, never in `on`.

### Scenarios

```text
auditor -> failAudit(auditId: id)
  --[default]--> [audit-failed]
  scenario "Fail an audit" {
    Given an audit is in progress
    When the auditor presses Fail
    Then the audit is recorded as failed
  }
```

A `scenario "name" { ... }` block goes right after the command or read model it checks, and there can be several.
It is for acceptance criteria and test material, written as Gherkin or in any other plain lines.
The body is kept exactly as written, apart from removing the common indentation, so brackets, quotes, colons and `#` are safe.
It ends at a line that holds only `}`.
A scenario outside a command or read model, or one after a context block closes, is an error.

#### Scenarios as steps

A scenario can also be written as steps, which the tools can check.
Lowercase keywords, one step to a line:

```eventline
user -> pay(id) in Account(id)
  --[too poor]--> reject NO_FUNDS
  --[default]--> [paid { id }]
  scenario "refused when there is no money" {
    given [account-opened { id: 1 }]
    when pay(id: 1)
    then reject NO_FUNDS
  }
```

- `given [...]` lists events that already happened, and may repeat.
- `when command(...)` is exactly one command, the one the scenario sits under.
- `then [...]` lists the events it records, or `then reject CODE` names a rejection of that command.
- A scenario with a line shaped like that is read as steps.
  Anything else, such as `Given a user`, stays prose, kept exactly as written.
  Mixing the two in one scenario is an error.
- `validate` warns when a step scenario lacks `when` or `then`, runs a different command, names an event nobody records or reads, or expects an event or rejection the command does not have.
- A rejection covered by a `then reject CODE` step needs no word match in prose for `--profile slicerm`.
- Read models and policies take prose scenarios for now.

`eventline-axi scenarios <file>` lists each scenario, what it checks and how many lines it has.
`validate` warns about an empty scenario or a repeated name under the same command or read model.

### Linking diagrams

`eventline-axi diagram --links` turns a box into a link to the same thing in another diagram.
The links are derived: the system context opens the containers, a container opens its data flow and its place on the board, a shard opens the boundary it holds, and each of those opens the way back up.
`@link` on a command, read model, policy or boundary replaces the derived links of that element, in every diagram where it appears:

```eventline
readmodel Orders(orderId) = [order-placed*(orderId)] => { status: text }
  @link(to="containers", node="view:Orders", label="Where Orders is stored")
  @link(url="https://wiki.example.com/runbooks/orders")
```

- `to` is a diagram: `eventmodel`, `context`, `containers`, `dataflow`, `deployment`, `contextmap` or `flow`.
  `node` is a box id on it, such as `view:Orders`, `cmd:postTweet`, `worker:mailer`, `api` or `flow:PlaceOrder:2`; leave it out to open the whole diagram.
- `url` is an address instead, and `label` is the tooltip.
- A box with several links shows one arrow badge for each, and the box itself opens the first.
- `validate` warns about a link to a diagram or box that does not exist, or to a diagram the model cannot draw yet.

### Outside facts: deduplication and correlation keys

A command an outside system issues is a fact someone else recorded, and it can arrive twice.
`@dedupe(scanId)` on the command, read model or policy that consumes it names the field that tells a repeat from a new one.
`@correlate(parcelRef)` names the field that ties the fact to something in your system.
Both can list several names, and both count as supplying those fields to the events and read models that carry them.
`validate --profile eventmodeling` hints at an outside command that has neither.

### Accepting a finding, and open questions

`@accept(rule="many-events", reason="One fact told in two parts")` on a command, read model, policy, boundary or worker says the team knows a rule reports something there, and why.
The finding stays in the list with its reason, and its severity does not change.
`validate` warns about an `@accept` with no reason or an unknown rule, and notes one that accepts nothing.
`rule` may name a namespace: `rule="eventline.many-events"` is the same as `rule="many-events"`, and `rule="arch.x"` names the `arch` extension's rule `x`.
An `@accept` for a namespace that is not loaded is not checked; `unchecked-namespace` counts it, as in `not checked: arch (1 accept)`.
Nothing accepts an invariant, such as a parse error or a `kernel` finding, so an `@accept` naming one is invalid.

`@hotspot("Does the guest lose the deposit?", kind=assumption, category=rule)` records something the model does not answer yet.
`kind` is `question` (the default), `assumption` or `request`; a request says what must change with `concerns="scenario"`.
`category` is `action`, `data`, `next`, `rule`, `example`, `view`, `who` or `time`, and `status` is `open` (the default) or `resolved`.
With `--profile eventmodeling` or `workshop`, an open hotspot is reported as a hint.

### Strings, comments and repeated blocks

- Inside a string, `\"` is a quote, `\\` is a backslash and `\n` is a line break.
- A comment starts at `//` when it begins a line or follows a space, so `https://example.com` and `db://host` are safe in values.
- A block comment runs from `/*` to the first `*/` and may span several lines; blocks do not nest.
  It opens wherever `//` would: anywhere between statements and words, but inside `( )`, `{ }` and `[ ]` only at the start of a line or after a space, `(`, `{`, `[` or `,`, and in a context attribute value only at its start or after a space.
  So `paths: src/*.dsl` stays a value, and `/*` inside a quoted string is never a comment.
- Inside a block comment, quotes are plain text, so the first `*/` closes it even inside quotes: switching off `cron "*/5 * * * *"` or a value such as `src/**/*.dsl` with a block closes the block early; use `//` on those lines.
- Scenario prose is kept as written, comments included; inside a typed step's brackets a block comment closes on its own line.
- An extension block reads comments as brackets do, but only `{` and `}` count toward its end, so a stray `)` in its text neither ends it nor hides a comment (see [Extension blocks](#extension-blocks)).
- A block comment that is never closed stops the parse with `Unclosed "/*"` at the line where it opened.
- A read model, boundary or named policy is defined once in its scope; a second definition is a parse error (see [Names in a context](#names-in-a-context)).
- A command written twice with the same actor and name is one command with more branches and facts.
  Each block keeps its own annotations, such as its own `@slice`, and the board draws one command.
- A command name written by several actors is also one command, with several callers.
  The board draws one command box with an actor box for each caller, and actors that differ only by case are one caller.
  The first caller's box is `actor:<name>` and each later one is `actor:<name>@<actor>`, such as `actor:save@bob`.
  The box shows the first block's parameters, and a caller whose parameters differ shows its own on its arrow, such as `(other)`.
  Every block of one command takes the same parameter list, and `validate` warns about one that differs in the same context or outside any context (`command-signature-mismatch`).
  The box sits in the boundary of the first block that names one and takes the slice of the first block.
  Annotations combine block by block, so `@planned` on any block marks the box planned and a later `@description` replaces an earlier one.
  A second `@slice` does not move the box, and the rule sets still read each block's own `@slice`.

### Layout

`eventline-axi format` and the Format button in the app lay a model out this way, and change nothing else.

- Indentation is two spaces per level.
- A line inside `{ }`, `( )` or `[ ]` sits one level inside the line that opened the bracket.
- A line that starts with a closing bracket sits at the level of the line that opened it.
- At the top level and inside a context, a statement's first line and a context attribute such as `description:` sit at the body's level, and every further line of the statement, such as `on [...]`, a `--[guard]-->` branch or a scenario head, one level deeper.
- A comment on a line of its own sits at the level of the code line after it, or at its body's level before a closing bracket or at the end of the file.
- A run of blank lines becomes one, and the file ends with one line break.
- Line breaks and spacing inside a line stay as written, so a long branch or field list keeps the lines you gave it.
- Text the parser keeps as written is never touched: extension blocks, scenario bodies, annotation arguments that span lines, block comments and strings that span lines.

### Conventions that need no syntax

These are plain attributes or annotations that tools can rely on.

- `ports: a, b` and `implements: a` on a context keep the ports a core declares and the ports an adapter implements.
  `validate` does not check them yet.
- `language: 1.2` in the `system` block records which version of the language wrote the file.
  A tool can refuse a file that names a newer one than it knows.
- `@description("...")` on a command or read model holds free text.
  Events have no place for one.

---

## Read models and screens

"View" means a screen to many Event Modeling practitioners, so eventline says plainly which is which.

- A **read model** is data folded from events: what a screen shows, what a query returns, or a projection that no screen shows (`@projection`).
  It is written with `readmodel` and drawn in the middle row of the board.
- A **screen** is where a person sees a read model or starts a command.
  eventline writes it as `@trigger(type=ui, name="CartScreen", part="Checkout button")` on a command or a read model.
  The board shows it on the arrow from the actor, for a command, or as `read in CartScreen`, for a read model.
- The same split holds for the other trigger types.
  An endpoint, a command line tool or an agent is where something is read or started, and never a read model itself.

```eventline
readmodel CartSummary(cartId: id) = [item-added*(cartId)] => { items: list[text], total: number }
  @trigger(type=ui, name="CartScreen", part="Cart summary")

customer -> checkout(cartId: id)
  @trigger(type=ui, name="CartScreen", part="Checkout button")
  from [CartSummary(cartId)]
  --[default]--> [order-placed]
```

The customer reads `CartSummary` in `CartScreen`, then starts `checkout` from the same screen.
`CartSummary` is the read model and `CartScreen` is the screen.
