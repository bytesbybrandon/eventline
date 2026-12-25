# The .arch text: archline's `arch` namespace

Status: archline's `.arch` reference, copied from the Dyad workbench (`docs/archline-extension.md` at `e073b39`) by spec 009 (FR-027).
Parts marked **Planned** are not built yet; everything else matches the engine in `src/`.

archline speaks to architects and engineers about the components that run a system.
It derives everything from the eventline model and adds only what eventline shouldn't know: load, latency, consistency trade-offs, packaging, placement and geography.
This document defines archline's namespace, its modules, its grammar and its rules, and says where the older document settings and requirements went.

## Shape

- **Namespace:** `arch`, defined with `@productline/kernel`.
  It doesn't declare the eventline version it requires yet, because the kernel can't check that without a host.
- **Carriers:** `*.arch` text, saved in the document as `arch`, and the `@arch.cache` and `@arch.shard` annotations in the eventline model.
  **Planned:** `extension arch { ... }` blocks in the eventline file and the other `@arch.*` annotations.
  All carriers parse into the same overlay.
- **Modules:** archline follows the same contract one level down.
  Each module owns its statements, its part of the overlay, its projection onto the diagram, and its rules.
  A file turns modules on with `uses`.

| Module | Statements | Projects onto | Replaces |
|---|---|---|---|
| `arch.style` | `style`, `group` | architecture style, persistence, topology, shared-store groupings | document `mode`, `persistence`, `topology`, store `groupings` |
| `arch.ops` | `C:`, `Q:`, `S:` and `default` lines | service sizing, caches, replicas, queues, failure handling | the "Users grew", "Latency increased" and "Traffic burst" requirements |
| `arch.deploy` | `unit`, `scale`, `run`, `target`, `zones` | deployable units, fixed counts, runtimes, load balancing | deployment `groupings`, document `scaling` (fixed instance counts) |
| `arch.data` | `store`, `primary`, `cache`, `cdn`, `tenancy` | read stores, primary stores, caches, CDN, tenancy | per-store replicas added by requirements |
| `arch.flow` | `workflow`, `undo`, `dead-letter` | workflows across services, dead-letter queue | nothing; new |
| `arch.geo` (**Planned**) | `region`, `replicate`, `residency` | regions, replication, residency | the `zones` line in `arch.deploy` until then |

"Availability target set" and "Fault tolerance" became the file-level `target` and `zones` statements in `arch.deploy`.

Modules depend on each other the way extensions do: `deploy` reads `style`, `data` reads both, and `ops` reads all three, since its rules compare loads with counts, caches and replicas.
`geo` will read `data`.
Turning off a module turns off the modules that depend on it, and archline says which ones.
`uses geo` is refused with a message that the module isn't available yet.

## The text

```
arch 1
uses style, ops, deploy, data

style eda event-sourced microservices

// ---- operations: one line per eventline command (C), read model (Q) or stream (S) ----
C: #post-tweet      (2k rps, burst x3) -> <100ms commit p99 | PC/EC  idempotent(tweetId)
C: #follow-user     (200 rps)          -> <150ms ack p99    | PA/EL
Q: #home-timeline   (50k rps)          -> <200ms p95        | PA/EL  cache
Q: #draft           (500 rps)          -> <50ms p95         | PC/EC
S: #home-timeline   (10k msg/s)        -> <20ms p95         | PA/EL  ephemeral drop-on-backpressure

// ---- deployment ----
target 99.95%
unit Social    { services: TweetFeed, UserTimeline }
scale TweetFeed fixed 4

// ---- data ----
store FeedReads { readmodels: #home-timeline; shard: userId; replicas: 2 }

// ---- planned: autoscaling and geography ----
// scale TweetFeed auto 2..12 on cpu 60%
// region us-east primary { zones: 3 }
// region eu-west { mode: passive }
// replicate FeedReads to eu-west async
// residency #user-profile in eu-west
```

### Lexical rules

- One statement per line.
  `//` and `/* */` comments work as in eventline.
- Braces hold `key: value` pairs separated by `;` or newlines.
  Lists are comma separated.
- A reference is `#id` (recommended) or an eventline name.
  A command, read model, service, worker or actor with an eventline `@id` is keyed by it, so renaming it in eventline keeps its node and its position (spec 011, ADR-0022).
  A line that names it by `#id` keeps applying after the rename; a line that names it by its old name names nothing and gets `arch.unknown-reference`.
  The panels write `#id` whenever the element has one.
  An `@id` written on two different elements keys none of them, and a line by it names nothing.
  A plain name that several contexts have is ambiguous: write it qualified, as `Context.Name`, or by `#id` (`arch.name-ambiguous`).
- Kinds are checked: `C:` must name a command, `Q:` a read model, `unit` lists services, and `store` lists read models.
- Numbers take `k` and `m` suffixes.
  Durations take `ms` and `s`.

### `arch.ops`: operation profiles

```
C: <command> (<scale>) -> <slo> | <pacelc>  [options]
Q: <read model> (<scale>) -> <slo> | <pacelc>  [options]
S: <read model or event> (<scale>) -> <slo> | <pacelc>  [options]
default (<scale>) [-> <slo>]
```

Only the name and the parentheses are required.
`()` uses the default load, and `<?ms` marks a response time that isn't decided.
`default` covers every command and read model without a load; with no `default` line it is 20 rps.
Its response time covers every command and read model without one and takes no measure; `default () -> <100ms p99` sets only that and sizes nothing.

| Part | Forms | Notes |
|---|---|---|
| scale | `2k rps`, `30k rpm`, `1M per min`, `500 concurrent`, plus `, burst xN` | Stored as typed; converted to rps for sizing. `concurrent` sizes connections and workers directly, not rps |
| slo | `<100ms p99`, `<1.5s p95`, with an optional measure: `ack`, `commit` or `read` | `ack` is the default for C, `read` for Q and S |
| pacelc | `PC/EC`, `PC/EL`, `PA/EC`, `PA/EL` | Partition choice / normal-operation choice |
| options | `idempotent(field, ...)`, `cache`, `fail-closed`, `fail-open`, `degrades("...")`, `ephemeral`, `drop-on-backpressure` | Each option is validated against the kind of line |

**What's filled in from eventline, not typed.**
The events a command records, the events a read model reads, the boundary a command decides in, and whether a read model updates `inline` or `async`.
archline shows them next to the line, so the profile can't contradict the model.

**Streams (`S:`).**
A stream pushes changes to a read model or occurrences of an event to clients.
It must name an eventline element.
This follows the derivation principle: anything worth streaming is a fact or a projection in the event model.
`ephemeral` means the *delivery* isn't durable (frames can be dropped and replayed from the read model on reconnect), not that the fact isn't recorded.

**Consistent reads.**
A query that must read the latest state, like the interview example's `LoadLatestCheckpoint`, is an eventline read model with `@update(inline)` and a `Q: ... | PC/EC` profile.
archline doesn't add a separate "read the aggregate" concept.

**Inline form (Planned).**
`@arch.op(2k rps -> <100ms commit p99 | PC/EC idempotent(tweetId))` on the command or read model.
The kind (C or Q) would be taken from the element.

### `arch.deploy`: units and scaling

```
target <percent>%
zones <n>
unit <Name> { services: <service, ...> }
scale <service or unit> fixed <n>
```

**Planned:** `readmodels` in a `unit`, `scale <service or unit> auto <min>..<max> [on cpu <n>% | on rps <n>]` and `scale <service or unit> to-zero <max>`.
Today `auto` and `to-zero` are refused with a message that they aren't available yet.

- `target` adds health checks, from 99.99% two instances of everything, and from 99.999% two zones.
- `zones` runs an instance in each zone and gives each store without replicas one.
- Every tier that runs more than one copy is one node: its label names one copy and ends in `×n`, or `×n–m` when bursts raise it (spec 012, ADR-0023).
  The entry tier, services, the stream fan-out and every set of replicas follow it, whether loads, a `scale` line, a `target` or `zones` set the count.
  Replicas are named by what they copy: `TweetFeed DB Replica ×2` for a primary store, `Timelines Replica` for a read store or read model.
  Read replicas are sized for the peak, so a burst raises their count instead of giving a range.
- Both set a minimum that later rules keep; `arch.scale-below-target` warns about fixed counts under it.
  Zones become a `region` property once `arch.geo` exists.
- With no `unit`, every service is its own unit.
- `unit`, `group`, `scale`, `run` and `primary` name a service or worker by `#id` or by its current name, ignoring case; both reach the same node.
  A service takes the `@id` of its eventline context, else its boundary, else its declared service.
- A unit deploys its services together, and each member keeps its own box and store (spec 009 B3).
  `scale`, `run` and `primary` lines naming a unit apply to each member without a line of its own, and ungrouping removes them.
- Load balancing is derived, not declared.
  Every unit with more than one instance gets a balanced route from the gateway (`route (lb)`).
  Service-to-service calls get an internal balancer only when a unit calls another unit directly.

**Serverless.**
`style ... serverless` is a third topology: the microservices split, with functions as the default runtime.
`run` lines make exceptions, in any topology:

```
run <service, unit, worker, API or Core> on containers
run <service, unit, worker, API or Core> on functions { max: <n> }
```

- A service on functions is drawn as one function per command.
  Each function still stands for its service in the trace.
- The serverless gateway has no replicas or load balancer.
  Functions have no instance count, so a `scale` line for one is reported as unused (`arch.scale-ignored`).
- `API` names a monolith's API, which becomes a single function.

### `arch.data`: stores and caches

`store` replaces the `cluster` statement Dyad planned earlier.

```
store <Name> { readmodels: <read model, ...>; kind: <kind>; shard: <field>; replicas: <n> }
primary [<service, group, unit or Core>] { kind: <kind>; shard: <field or none>; replicas: <n>; relay: <cdc or polling> }
cache <read model> [redis | memcache | bergcache] [ttl <duration>]
cache <read model> none
```

- Kinds: `relational`, `document`, `key-value`, `wide-column`, `search`, `in-memory`, `object`.
- `store` holds read models.
  It is a physical placement, not a shared schema, so sharing one doesn't couple them.
  A read model with no store is drawn with no store of its own.
- `primary` sets up a store that services write to.
  Without a name it is a monolith's one store.
- `relay` picks how a state store's outbox reaches the bus.
  Only state stores in a design with a bus have a relay; event stores publish directly, and `arch.relay-unused` warns about a relay no store uses (spec 009 B2).
  In an imported split design, a store that no command or policy writes has no relay either, and `arch.relay-unwritten` warns about a relay chosen for it (spec 009 B16).
- **Defaults from eventline:** `@arch.shard(field)` on a boundary shards the primary store.
  `@arch.cache` on a read model sets the cache, as `@arch.cache(redis, ttl=5m)`; without an engine it is the generic read cache.
  The text wins over both.
  eventline keeps `@arch.*` for archline without checking it.
  The plain `@partition`, `@cache`, `@bergcache`, `@redis` and `@memcache` are not read (decided 2026-12-22, after eventline 1.28.0 dropped them from its known annotations).
- `shard` on a store should be a parameter of every member, because reads look a member up by its parameters.
  When it isn't, `arch.shard-field-missing` warns that those reads go to every shard.
- `arch.function-connections` warns when functions write to a relational primary, which needs a connection pooler.

**CDN and tenancy** (also in `arch.data`):

```
cdn <read model> [ttl <duration>] [hit <n>%]
tenancy shared | per-tenant | hybrid by <field> [{ dedicated: <tenant, ...> }]
```

- A CDN takes its share of a query's load (90% unless `hit` says otherwise) before anything is sized.
  A strict (EC) query gets none, and `arch.stale-copy` says so.
- `shared` and `hybrid` default the shard key of every store to the tenant field.
  The model's `@arch.shard` still wins, and `arch.tenant-shard` warns when it names something else.
  `arch.tenant-lookup` warns about read models that can be read without the tenant field.
- `per-tenant` and `hybrid` add a Tenant Catalog.
  `hybrid` also draws one dedicated copy of each store with its replicas.

### Failure handling (`arch.ops`)

`fail-open`, `fail-closed`, `degrades("...")`, `timeout(<duration>)` and `limit(<load> [per <field>])` are options of C and Q lines.
They mark the call the entry tier makes (`breaker` or `timeout` in its label, the details in `edge.guards`), and a limit adds shared counters.
Rules: `timeout-missing`, `failure-undecided`, `timeout-over-slo`, `fail-open-strict`, `limit-below-load`.
A line with options but no load doesn't switch on load-based sizing.

### `arch.flow`: workflows and dead letters

```
workflow <first command> choreographed | orchestrated
undo <command> with <command>
undo <command> none
dead-letter after <n>
```

A workflow is derived, not declared: a policy reacts to an event of one service with a command of a service that has another store.
Services in one `group` share a store, so a step between them doesn't count; services in one `unit` keep their own stores, so a step between them does.
The undo command is an eventline command; only the pairing is archline's.
`undo-missing` warns about steps nothing takes back, `workflow-ignored` about a line that names no workflow, and `dead-letter-missing` (info) about queued commands without a dead-letter queue.

### `arch.geo`: regions (Planned)

```
region <name> [primary] { zones: <n>; mode: active | passive }
replicate <store> to <region, ...> sync | async
residency <element> in <region, ...>
```

## Projection: from overlay to diagram

The overlay feeds the pipeline in `src/domain/projection.js`.
`translateEventlineModel` builds the logical draft, and each module then applies its projection in dependency order.
These rules replaced the per-requirement rules:

| Input | Architecture effect |
|---|---|
| Service load | The sum of the C lines it handles sizes its instances, at 700 rps or 1,000 connections each. The gateway is sized from everything, at 10,000 each. A monolith's API serves both C and Q. In split topologies the gateway queries read models directly, so Q lines size the read model, not a service |
| `burst xN` | The ceiling is the load with every burst at once, shown as `×2–6`. A command gets a burst queue only with an EL choice and an SLO that measures `ack` |
| `C` with PC/EC | Synchronous commit to the primary store. No queue in front of it |
| `C` with PA/EL | Accept now, process later. A queue and worker are allowed |
| `Q` with PA/EL | Read model, with a cache when `cache` is set, and replicas when the load exceeds one node (10,000 rps). A cached one gets no replicas, and one placed on a `store` uses that store's `replicas` |
| `Q` with PC/EC | Reads an inline-updated read model or the primary. No cache, no replica |
| `S` | A push channel from the read model's projector to the gateway, with a fan-out node when the scale needs one |
| `unit` | A box around its members, each keeping its own box and store |
| `store` | A read store holding its read models, with replicas and a shard label |
| `region` / `replicate` (**Planned**) | Lanes, with replication edges labelled `sync` or `async` |

**Precedence:** an explicit `scale ... fixed` wins over derived sizing.

**Views:** the view shows the components eventline implies, plus what the modules add.
**Planned:** a separate deployment view of units, stores and regions, driven by the same overlay.

## Rules

| Rule | Tier | Default | Fires when |
|---|---|---|---|
| `arch.parse` | invariant | error | The text can't be read: an unknown statement or value, the wrong kind of element (`C:` names a read model), or two lines that contradict each other. The kernel gives every finding of a parser this id, and only the host may define other invariants |
| `arch.unknown-reference` | extension | warn | A line names something the model does not have |
| `arch.name-ambiguous` | extension | warn | A line uses a plain name that several contexts have |
| `arch.query-consistency` | extension | warn | A `Q:` with an EC choice reads a read model whose `@update` isn't `inline`. A warning, because text with an error can't be applied |
| `arch.stale-copy` | extension | warn | A `Q:` with an EC choice has a cache (which isn't drawn) or a store with replicas |
| `arch.read-capacity` | extension | warn | A `Q:` needs more than one node and nothing covers it |
| `arch.scale-below-load` | extension | warn | A fixed count is lower than the service's load needs |
| `arch.idempotency-missing` | extension | warn | A queued command has no `idempotent(...)` and no eventline `@dedupe` |
| `arch.shard-field-missing` | extension | warn | A store's shard field isn't a parameter of every member |
| `arch.function-connections` | extension | warn | Functions write to a relational primary store |
| `arch.scale-below-target` | extension | warn | A fixed count is lower than the target or the zones need |
| `arch.scale-ignored` | extension | warn | A `scale` line names something that runs on functions |
| `arch.relay-unused` | extension | warn | An outbox relay is chosen for a store that has none |
| `arch.relay-unwritten` | extension | warn | An outbox relay is chosen for a store nothing writes |
| `arch.event-unrecorded` | extension | warn | Without a bus, a read model or worker hears an event that nothing records |
| `arch.read-model-unfed` | extension | warn | Without a bus, a read model lists no events |
| `arch.unprofiled` | extension | info | Commands or read models that have no profile, counted, starting with the first |
| `arch.replication-consistency` (**Planned**, with `arch.geo`) | extension | error | Data a PC/EC operation reads is replicated `async` to a region that serves it as `active` |
| `arch.residency-violation` (**Planned**, with `arch.geo`) | extension | error | Data with residency is replicated outside its regions |
| `arch.slo-unreachable` (**Planned**) | extension | warn | The SLO is tighter than the path's floor (hops × per-hop floor). Needs a latency model |
| `arch.unit-mixed-profile` (**Planned**) | extension | info | A unit mixes PC/EC and PA/EL operations, or scales that differ more than 10× |

Dropped: `arch.command-queued-commit` (the projection never puts a queue in front of such a command) and `arch.legacy-system-block` (archline doesn't read eventline's `system { slo, region }`, which eventline deprecates).
The failure and tenancy rules are listed with their statements above.
`RULES` in `src/index.js` holds the severity, title, why and fix of each rule that is built.

### Profiles (Planned)

| Profile | Includes | Use |
|---|---|---|
| `arch:sketch` | `eventline:workshop` | Interviews and whiteboarding. Everything except invariants is info |
| `arch:design` | `eventline:eventmodeling` | The default |
| `arch:production` | `eventline:slicerm` | `arch.idempotency-missing` and `arch.unprofiled` raised to warn |

The profiles need eventline's host definition, which it doesn't export.

## Document and timeline

The `.arch` text is the source of truth for everything it covers.
The document saves format 7: `version`, `arch`, the model's `source` text, `positions` and `history` (ADR-0019, ADR-0020).
The draft is translated again from `source` when the document is opened, so the parser is injected into `decodeDocument`; every other version is refused, and nothing is upgraded.

- **The timeline is the history of the model and its text.**
  Each entry records a change to the eventline text or the `.arch` text: the `.arch` lines added and removed, and what that did to the diagram.
  Entries are written when the change happens and aren't replayed.
- **Requirements are gone** (ADR-0016).
  There are no shortcut buttons either: the Load tab and the text say the same things.

Where each removed field or requirement went:

| Removed field or requirement | `.arch` statement |
|---|---|
| `mode`, `persistence`, `topology` | `style ...` |
| `groupings` | `group ...` and `unit ...` |
| `scaling` fixed counts | `scale <service> fixed <n>` |
| `architecture-users-grown` | the scale of every `C:` and `Q:` line, starting from the `default` line |
| `architecture-trafficburst-detected` | `burst xN` on the affected lines |
| `architecture-latency-increased` | `cache` on the affected `Q:` lines |
| `architecture-faulttolerance-required` | `zones <n>` |
| `architecture-availabilitytarget-set` | `target <n>%` |

## Code layout

```
src/domain/
  arch/
    lexer.js      lines, braces, references, units
    modules/
      style.js    statements, overlay, projection, rules: the same shape for every module
      ops.js
      deploy.js
      data.js
      flow.js
    rules.js      severity, title, why and fix of each rule
    extension.js  defineExtension({ namespace: 'arch', ... }) over the modules, and the registry that runs it
    edit.js       line edits the commands make, keeping comments
    groupings.js  group and unit lines
    index.js      parseArch: text to diagnostics and document fields
  entry.js        load balancer, instances and zones
src/adapters/eventline.js   model to logical draft, with @arch.cache and @arch.shard
```

Each module exports `{ name, requires, init, statements, checks, rules, resolve }`, so adding or removing a module doesn't touch the others.
`checks` find errors in the text and run in the parser; `rules` are about the design and run in the kernel.
Modules are archline's own: to the kernel, `arch` is one extension.

## Rollout

1. **Done:** `arch.style` and `arch.deploy` with name references.
   - `style` (values in any order; an axis left out keeps its default), `group Name { services: ... }` (shared store), `unit Name { services: ... }` (deployed together) and `scale <service or unit> fixed <n>`.
   - A grouping's id is its name in kebab case, so the text alone decides node ids (`og:<id>`).
   - Style, groupings and counts are recomputed from the text on every change and on load.
     The header toggles and the panels rewrite only the statements they change, so comments survive.
   - Text with an error is never applied.
     Unknown service names are warnings.
2. **Done:** `arch.ops`, with the projection, the consistency rules and the Load tab.
   It replaced Requirements.
   Still planned: `arch.unit-mixed-profile`.
3. **Done:** `arch.data` and serverless.
   The Data tab writes `store`, `primary` and `cache` lines, and the Services tab writes `run` lines.
   Still planned: a separate deployment view.
4. **Planned:** `arch.geo`.
5. **Done:** `@productline/kernel` runs the parser and the rules; `#id` references in the text; `@arch.cache` and `@arch.shard`, read by the importer; node keys by `@id` and context (spec 009 phase 4, ADR-0020), extended to services, workers and actors (spec 011, ADR-0022).
   Still planned: the other `@arch.*` annotations, checking them as a kernel extension, and `extension arch` blocks.
   `parse()` returns the annotations and blocks as raw text, which the kernel can run in the browser.
   The kernel's conformance suite loads CommonJS files, so it can't run on these ES modules as they are.

## Open questions

1. **Decided: unprofiled operations use one file-level `default` line.**
   The Load tab and `arch.unprofiled` show which ones do.
2. **Is `S:` a line kind or an option on `Q:`?**
   This document uses its own kind, because a stream's scale is in messages, not requests.
3. **Decided: `style` lives in the text.**
   The text describes the whole architecture on its own; the header toggles edit its `style` line.
