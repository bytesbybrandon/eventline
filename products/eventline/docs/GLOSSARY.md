# Domain Model Glossary: System Design DSL

This glossary captures the precise definitions that emerged from grilling and domain modeling work. **Use this as the canonical reference for DSL terminology.**

---

## Core Concepts

### Fact

A **Fact** is a typed precondition input to a command decider.

Facts are resolved at command handling time and bind to guard evaluation.
Every fact has a declared source (Event or Read model) and consistency contract.
Facts are never raw data; they are assertions bound to a specific command execution within a boundary.

A fact can be one of two kinds:
- **Event Fact**: resolved from event history; represents what must have happened.
- **Read model fact**: resolved from a projection; represents current state.

**Example:**
```text
// fragment: a fact clause
on [ user-authenticated(userId) ]              ← Event Fact
from [ UserTierCache(userId) as tier ]         ← Read model fact
```

---

### Event

An **Event** is the authoritative, append-only record of a domain state transition that already occurred.

Event names must follow:

```text
{aggregate}[-fragments]*-{verb}
```

Examples:
- `payment-applied`
- `package-delivery-stalled`
- `request-logged`

Events are the single source of truth for:
- Write-side correctness (guards check events to decide)
- Replay (projections recompute from events)
- Audit (events form an immutable ledger)

Events can be queried in commands via `on [...]` clauses.
Temporal operators (e.g., `*` for "zero or more in window") apply only to events, not read models.

**Key property:** Events are never mutated; they are only appended.

**Example:**
```text
event user-authenticated { userId, email, tier, authenticatedAt }
event request-logged { userId, resourceId, timestamp, count }
event rate-limit-exceeded { userId, resourceId, retryAfter }
```

---

### Read model

A **Read model** is a deterministic projection derived from events for read efficiency.
It is written with `readmodel`; `view` is the short form and means the same.
It is not a screen: a screen is where a person sees a read model (see [Screen](#screen)).

Read models are:
- **Derived, not authoritative:** Computed from events; if a projection falls behind, its outputs can be stale.
- **Optimized for queries:** May use caching, denormalization, or other performance tricks.
- **Materialized or computed:** Can be eagerly cached (Bergcache) or computed on-demand.

Read models are read in commands via `from [...]` clauses.
Freshness policy must be declared or inferred (default: eventual consistency).

**Key property:** Read models can be reconstructed from events; they are not primary domain state.

**Example:**
```text
readmodel UserQuotaWindow(userId, minute) = [
  request-logged*(userId, minute)
] => {
  count,
  remaining: limit - count,
  windowStart, windowEnd
} @bergcache(ttl=60s)

readmodel UserTierCache(userId) = [
  tier-assigned(userId, tier)
] => { tier, limit } @bergcache(ttl=24h)
```

---

### To-do read model

An Event Modeling convention: an automation starts from a read model that lists the work still pending, so the work is visible and the automation can resume it after a failure or a restart.
It is not needed for consistency, because the command the automation calls checks against events.
The `eventmodeling` and `slicerm` rule sets suggest one (rule `automation-reads-event`), and the board draws an implied one under those rule sets and `workshop`.

---

### View

The short form of `readmodel`, and an older name for a [read model](#read-model).
Many Event Modeling practitioners mean a screen by "view", so eventline says read model for the data and [screen](#screen) for where it is shown.

---

### Screen

A **Screen** is where a person sees a read model or starts a command.
eventline writes it as `@trigger(type=ui, name="CartScreen", part="Checkout button")` on a command or a read model.
The board shows it on the arrow from the actor, for a command, or as `read in CartScreen`, for a read model.

An endpoint, a command line tool or an agent is also a place where something is read or started.
None of them is a read model.

---

### Command

A **Command** is an intent evaluated by a pure decider against resolved Facts.

Commands:
- Accept actor input and parameters.
- Declare event preconditions (`on`) and read model preconditions (`from`).
- Apply guards to Facts to make decisions.
- Emit zero or more Events atomically within a Boundary.

Commands are **pure:** they do not write Read models themselves; an inline Read model is updated in the same transaction as the events a command records.
Read models are updated asynchronously by projection workers after events commit, unless they state `@update(inline)`; a read model with no `@update` leaves its mode unstated.

**Example:**
```text
user -> makeRequest(resourceId)
on [
  user-authenticated(userId),
  request-logged*(userId, currentMinute)
]
from [
  UserTierCache(userId) as tier
]
  --[count(request-logged) < tier.limit]--> [ request-logged {...} ]
  --[count(request-logged) >= tier.limit]--> [ rate-limit-exceeded {...} ]
```

---

### Boundary (Dynamic Consistency Boundary)

A **Boundary** defines the atomicity, isolation scope, and partition key for command execution.

Boundaries:
- Partition state by key (e.g., `userId`, `window`).
- Ensure that all reads and writes within one command execution are consistent with the same version of event history.
- Allow concurrent commands on *different* partitions; serialize commands on the *same* partition.

**Key property:** All Facts resolved in `on` are read from the same consistent snapshot of events.
Read models in `from` may be stale (subject to freshness policy).

**Example:**
```text
boundary UserRateLimit(userId, currentMinute)
  @partition(shardKey="userId", fanout=100000)
  @leader("primary-region", failover="secondary-region")
  @replication(mode="async", lag_sla="<5s")
```

`@replication(...)` and `@leader(...)` are free annotations that nothing checks.
To state what a write does when regions lose contact, use [`@split(refuse)` or `@split(accept)`](./LANGUAGE.md#split-choice).

**Stating the boundary on a command:** a command names the boundary it decides in with `in BoundaryName(key)` after its parameters.

```text
boundary UserTimeline(userId)

user -> postTweet(content, media?) in UserTimeline(userId)
  --[default]--> [tweet-created { tweetId, userId, content }]
```

Tools use the clause to bracket the command and its events on an Event Modeling board.
Without it a model still parses, and `eventline-axi validate` notes that the command does not state a boundary, a tag query or an append condition.
A [tag query](#tag-query) also states a decision's boundary, because in a dynamic consistency boundary the boundary is the query a decision reads.
The decision's [append condition](#append-condition) checks its write against that read.

---

### Policy

A **Policy** is an automated reaction to events.

Policies:
- Listen for events.
- Apply guards to decide actions.
- May emit a command or another domain event.
- Are eventually consistent (may observe events out-of-order or with delay).

In most operational workflows, the policy resolves to a command, which then becomes the next step in the same event-driven chain.
Policies are the primary mechanism for resilience, monitoring, and cross-boundary coordination.

**Example:**
```text
request-logged { userId }
  --[count_burst > quota * 2 in 1s]--> [
    quota-anomaly-detected { userId, excessCount }
  ]

quota-anomaly-detected { userId, excessCount }
  --[anomaly_score > 0.7]--> waf-svc -> temporaryBlock(userId, 5m)
```

---

### Context

A bounded context: a group of commands, read models and policies with its own language and rules, written as `context Name { ... }`.
It lists the events other contexts may rely on in `publishes`.
It is not a [boundary](#boundary-dynamic-consistency-boundary), which is a consistency scope.
Its read models, commands, boundaries and named policies belong to it, so two contexts may each define a name, and `Context.Name` reaches another context's element (see [Names in a context](LANGUAGE.md#names-in-a-context)).

### Refusal

`--[guard]--> reject CODE`: a command that refuses and records no event.
Use an event instead when the refusal must be remembered.

### Note

`@note("...")` free text on a command, read model, policy or boundary, for what the notation does not model.

### Timer

`every N unit` or `cron "..."` starts a policy on a schedule instead of an event.

### Named policy

`policy NotifyLiker = tweet-liked { tweetId } -> ...`: a policy with a name of its own, unique in the model.
The board draws it as one processor that lists its workers, and the tools call it `policy NotifyLiker`.
See [Named policies](./LANGUAGE.md#named-policies).

### Declared event

`event item-added { cartId, sku }`: an event written down before, or without, anything that records it.
It stays off the board until something uses it, and is marked `declared` rather than assumed when nothing records it.
Its field list is the contract its recordings are checked against.
See [Predefined events](./LANGUAGE.md#predefined-events).

### Tag

`@tags(pair: sorted(swiperId, targetId), swiper: swiperId)` on an event declaration: a name and a value computed from the event's fields, which a dynamic consistency boundary store uses to find the events a decision needs.
One event can carry several tags, so it can matter to several decisions.
A command reads events by tag with a [tag query](#tag-query).
See [Tags](./LANGUAGE.md#tags).

### Tag query

`#swiper: swiperId` in a command's `on [...]` fact: reads the events whose tag `swiper` has the value the command computes from its own inputs.
The tag queries a decision reads are its consistency boundary in a dynamic consistency boundary store, and its default [append condition](#append-condition) covers them.
See [Tag queries](./LANGUAGE.md#tag-queries).

### Append condition

The check a store makes when a decision writes: the write fails when an event matching the condition was appended after the decision read.
A command with a tag query or `in Name(key)` has one by default over everything it reads; `@append(#pair)` narrows it, and `@conflict(retry=3)` or `@conflict(fail)` says what happens when it fails.
See [Append conditions](./LANGUAGE.md#append-conditions).

### Update mode

How a read model keeps up with its events: `@update(inline)`, in the same transaction as the write that records them, or `@update(async)`, by a projector after the write commits, so it can lag.
Only an inline read model gives what `@strong` asks for; with no `@update` the mode is not stated.
See [Update modes](./LANGUAGE.md#update-modes).

### Response

What a command's caller receives from its write: the first `@returns` alternative the branch that ran recorded, a reject code on a refusal, or the conflict when the write fails.
It comes from the write itself, so it never lags behind like a read model can.
See [Responses](./LANGUAGE.md#responses).

### Position

Where the event store stands after a write, returned to the caller of a command with `@position`.
The caller passes it to a query of a read model with `@awaits(...)`, which waits until the projection reaches it, so the caller reads its own write.
See [Read your own writes](./LANGUAGE.md#read-your-own-writes).

### Split choice

What writes in a scope do while its regions cannot reach each other: `@split(refuse)` refuses them to stay consistent, `@split(accept)` accepts them in each region to be reconciled later.
It sits on a boundary, or on a command with no boundary, and is the partition half of PACELC.
See [Split choice](./LANGUAGE.md#split-choice).

### Trigger

`@trigger(type, name, part, route)` on a command or read model: the screen, endpoint, command line tool or agent an actor uses to reach it, the part of it (a button, a toggled read model), and the route it calls.
A scheduled job is a [timer](#timer), not a trigger.

### Slice

One step of the process: a state change (a trigger, one command, the events it records), a state view (a read model and what shows it), an automation, or a translation.
`@slice("name")` names the slice a command, read model or policy belongs to.
A slice has one command and defines one read model, but it may read any number of read models that other slices define.

### Link

`@link(to="containers", node="view:Orders")` or `@link(url="...")` on a command, read model, policy or boundary says where its box leads in the diagrams.
Without it, `diagrams --links` derives links between the diagrams of one model.

### Deduplication key

`@dedupe(field)`: the field of an outside fact that tells a repeat delivery from a new one.
`@correlate(field)` is the field that ties it to something in the system.
See [Outside facts](./LANGUAGE.md#outside-facts-deduplication-and-correlation-keys).

### Hotspot

`@hotspot("question")`: something the model does not answer yet, kept in the model instead of a side note.
See [Accepting a finding, and open questions](./LANGUAGE.md#accepting-a-finding-and-open-questions).

### Accepted finding

`@accept(rule="many-events", reason="One fact told in two parts")` on a command, read model, policy or boundary: the team knows a rule reports something there, and why.
The finding stays in the list with its reason, and its severity does not change.
See [Accepting a finding, and open questions](./LANGUAGE.md#accepting-a-finding-and-open-questions).

### Scenario

`scenario "name" { ... }` right after a command or read model: acceptance criteria kept with the model.
It is prose, or `given`, `when` and `then` steps that `validate` checks against the command.
See [Scenarios](./LANGUAGE.md#scenarios).
### Profile

A named set of validation rules: `core` (always on), `workshop` (the guidelines, all as hints), `eventmodeling` (the Event Modeling guidelines) and `slicerm` (stricter, for tools where a slice is one unit of delivery).
Each includes the one before it.
See [the rules reference](./RULES.md).

## Derived Concepts

### Guard

A **Guard** is a boolean condition evaluated during command execution that branches behavior.

Guards:
- Are written as predicates over resolved Facts: `count < tier.limit`.
- Use `--[guard]-->` syntax to show the transition arrow with decision embedded.
- Determine which events are emitted.

Guards are **pure functions** of Facts; they do not perform I/O or mutations.

---

### Partition Key

A **Partition Key** is the attribute(s) used to shard state within a Boundary.

The partition key determines:
- Which shard a command's Facts are read from.
- Which shard a command's Events are appended to.
- Concurrency isolation: commands with the same partition key serialize; commands with different keys run concurrently.

**Example:** Partition by `userId` means all requests from one user go to one shard (same partition key), but requests from different users can run in parallel (different keys).

---

### Consistency Model

The **Consistency Model** describes when Facts become visible to subsequent commands.

- **on [...]** (event facts): Evaluated at command time; visible within the boundary's isolation scope.
- **from [...]** (read model facts): Subject to freshness policy; may be stale.

**Default:** Read models are eventual-consistent (stale is acceptable unless otherwise specified).

---

### Freshness Policy

A **Freshness Policy** specifies how recent a read model must be.

Options:
- `@fresh<X>`: Read model must be updated within X duration (e.g., `@fresh<60s>` means < 1 minute old).
- `@eventual`: Read model is eventually consistent; staleness is acceptable.
- `@strong`: Read model must reflect all prior events (expensive; rarely needed).

**Default:** `@eventual` (no staleness bound).

`@strong` means current up to every write committed before the read, and only a read model updated inline, in the write's transaction, provides it.
A position wait (`@awaits`) does not: it makes a read current up to the caller's own write only.

**Example:**
```text
// fragment: a fact clause
from [
  UserTierCache(userId) @eventual,       ← tier changes daily, staleness OK
  request-count(userId, minute) @fresh<1s> ← quota must be recent
]
```

---

### Confidence Metadata

**Confidence metadata** marks certainty of an emitted event outcome when source quality differs (for example stale-cache fallback).

Use `@confidence(...)` on the event emission instead of creating duplicate event names solely for confidence differences.

**Example:**
```text
// fragment: an emitted event
--[guard]--> [request-logged { userId, requestMinute, requestAt } @confidence(level="low", reason="stale_quota", asOf=cache.timestamp)]
```

---

### Time Semantics

**Time semantics** define exactly which clock and window model the DSL is using.

- `clock.wall()` = processing-time wall clock
- `window.floor(t, 1m)` = minute bucket for time `t`
- `window.end(bucket, 1m)` = bucket end timestamp

Boundary-level `@time(...)` annotations declare default behavior and skew assumptions.

**Example:**
```text
boundary UserRateLimit(userId, currentMinute)
  @time(window="fixed:1m", source="clock.wall", clockSkewBudget="<250ms")
```

---

### Cost Annotation

`@cost(...)` captures expected scale and resource assumptions near the modeled component.

Use it on boundaries, read models, and heavy policies to make trade-offs reviewable during design.

**Example:**
```text
// fragment: annotations
@cost(regions=3, shardFanout=100000, writeRpsPeak=50000)
@cost(memory="~6MB/region", readRpsPeak=50000)
```

---

### Operations Annotation

`@ops(...)` captures runtime ownership and operating expectations.

Common fields: `owner`, `slo`, `alerts`, `dashboard`, `runbook`, `traces`.

**Example:**
```text
// fragment: annotations
@ops(owner="traffic-platform", slo="99.99%", alert="rate-limit-shard-unavailable")
@ops(runbook="runbooks/rate-limit-failover.md", traces=["makeRequest"])
```

---

### Boundary-Consistent Read

A **Boundary-Consistent Read** is a read of all Facts within a command's Boundary that is guaranteed to reflect the same version of event history.

This means:
- All `on [...]` events are read from the same snapshot.
- No events arrive between reading different event facts.
- Guards see a coherent view of history.

This does NOT mean events are up-to-date globally; they are up-to-date within the boundary's partition.

---

### Projection

A **Projection** is the process of deriving a Read model from events.

Projections:
- Transform events into readable state (e.g., sum requests per minute → count).
- Run asynchronously after events commit.
- Can be replayed if state is lost.

Projections are the implementation of Read models; the DSL models projections as Read models.

---

### Saga

A **Saga** is a multi-step workflow coordinated by policies.

A saga is:
- Not a single command (single atomic boundary).
- A choreography of commands triggered by events and policies.
- Implements distributed transactions.

**Example:** Transfer-funds saga:
1. User issues `transferFunds` command.
2. Command emits `funds-reserved` event.
3. Policy listens for `funds-reserved`, triggers `chargeSourceWallet`.
4. That command emits `source-charged`.
5. Policy listens, triggers `depositDestinationWallet`.
6. Final command emits `transfer-complete`.

In DSL: commands/policies handle each step; boundaries ensure atomicity within each step.

---

## Usage Patterns

### When to Use Events in `on`

Use event facts when:
- The condition **must have happened** (e.g., user authenticated, payment authorized).
- You need **causal ordering** (e.g., before we log a request, we need proof of authentication).
- The condition is **audit-critical** (i.e., should be logged for compliance).

**Example:**
```text
// fragment: a fact clause
on [ user-authenticated(userId), tier-assigned(userId, tier) ]
```

### When to Use Read Models in `from`

Use read model facts when:
- You need **current state** (e.g., what's the user's tier *now*?).
- The value **changes frequently** and recomputing is expensive (e.g., request count in a window).
- **Staleness is acceptable** (within bounds of freshness policy).
- The fact is a **performance optimization** (e.g., cached tier vs re-reading from tier-assignment events).

**Example:**
```text
// fragment: a fact clause
from [
  UserTierCache(userId) @eventual,
  user-quota-window(userId, minute) @fresh<1s>
]
```

### When to Use Policies

Use policies when:
- You need **eventual reactions** (e.g., detect abuse, trigger failover).
- **Distributed coordination** is needed (crossing boundaries).
- **Asynchrony is acceptable** (events may arrive out-of-order or with delay).

**Example:**
```text
quota-anomaly-detected { userId, excessCount }
  --[anomaly_score > 0.7]--> waf-service -> blockUser(userId)
```

---

## Anti-Patterns

### ❌ Mixing Events and Read Models in `on`

**Bad:**
```text
// counterexample
on [
  user-authenticated(userId),  ← event
  user-tier(userId),           ← read model (ambiguous!)
  request-logged*(userId, min) ← event
]
```

**Good:**
```text
// fragment: fact clauses
on [ user-authenticated(userId), request-logged*(userId, min) ]
from [ UserTierCache(userId) ]
```

**Why:** Mixing obscures which facts are authoritative vs cached.

---

### ❌ Assuming Read Models Are Always Fresh

**Bad:**
```text
// counterexample
from [ UserTierCache(userId) ]  ← no staleness bound; might be 24h old!
  --[tier == "premium"]--> [ charge-premium-rate { ... } ]
```

**Good:**
```text
// fragment: part of a command
from [ UserTierCache(userId) @fresh<1h> ]  ← explicit staleness bound
  --[tier == "premium"]--> [ charge-premium-rate { ... } ]
```

**Why:** Staleness assumptions must be explicit; lazy inference causes surprises.

---

### ❌ Putting Temporal Operators on Read Models

**Bad:**
```text
// counterexample
from [ user-requests(userId)* over 1m ]  ← wrong; temporal is for events
```

**Good:**
```text
// fragment: a fact clause
on [ request-logged*(userId, window: 1m) ]
```

**Why:** Temporal windows describe event history; read models describe current state.

---

### ❌ Commands Mutating Read Models

**Bad:**
```text
// In a command:
user-tier.limit := 200  ← NO! Read models are read-only.
```

**Good:**
```text
// fragment: part of a command and a policy
// Command emits event:
  --[new_plan == "pro"]--> [ user-upgraded-to-pro { userId } ]

// Policy listens and any projection updates read models asynchronously:
user-upgraded-to-pro { userId }
  -> tier-projector -> update-user-tier-cache(userId, "pro")
```

**Why:** Commands are pure; all mutations flow through events.

---

## Summary Table

| Concept | Role | Source | Mutability | Consistency |
|---------|------|--------|-----------|---|
| **Event** | Authoritative record | Appended by commands | Immutable | Boundary-consistent (within partition) |
| **Read model** | What a screen shows or a query returns | Computed from events | Immutable (from command perspective) | Subject to freshness policy (default: eventual) |
| **Fact** | Precondition to command | Event or Read model | Immutable | Varies by kind |
| **Command** | Intent decider | Actor (client) | No; only emits events | Atomic within boundary |
| **Boundary** | Consistency scope | Configuration | No | Defines isolation and atomicity |
| **Policy** | Automated reaction | Event listener | No; only emits new events | Eventually consistent |
| **Actor** | System user/service | Declaration | No | N/A |
| **System Context** | System environment | Declaration | No | N/A |

---

## System-Level Concepts

### Actor

An **Actor** is a person, service, or system that interacts with the domain.
Actors are declared explicitly and used in commands to model who can do what.

Actors have attributes: `auth` (authentication method), `tier` (access level), `scope` (permissions), and `rateLimit` (implicit limits).

**Example:**
```text
actor User { auth: session, tier: free|pro }
actor Admin { auth: oauth, mfa: required }
actor Visitor { auth: none }
```

Actors make the "who can do what" question impossible to ignore.
Without explicit actors, commands like `user -> makeRequest()` hide authentication, authorization, and abuse patterns.

---

### System Context

A **System Context** is a top-level declaration of the system's external dependencies, global SLAs, regions, data classification, and constraints.

**Example:**
```text
system RateLimiterAPI {
  external: stripe (payment-gateway), sentry (monitoring)
  slo: 99.99% uptime, p99 < 2ms
  region: us-primary, eu-secondary
  data-classification: pii
}
```

System context grounds the numbers in the model (`@cost`, `@ops`, `@slo`) in real constraints.
It also makes external dependencies and failure modes visible.

---

## References

- **System Design DSL:** README.md
- **Interview Simulation:** INTERVIEW_SIMULATION.md
- **ADR (Events vs Views):** ADR-EVENTS-VS-VIEWS.md
- **Actors:** ACTORS.md
- **System Context:** SYSTEM-CONTEXT.md
- **Thinking Guide:** THINKING-GUIDE.md

