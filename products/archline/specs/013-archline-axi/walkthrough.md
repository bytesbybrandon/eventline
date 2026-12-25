# archline-axi walkthrough on the billing model

This walks the commands of [spec.md](spec.md) through the billing model, `test/fixtures/cli/billing.dsl`, a copy of `specs/068-frontline/examples/billing.dsl`.

## Which outputs are real

- Every block was printed by `bin/archline-axi.mjs` on branch `feat/archline-axi`, with the fixtures in `test/fixtures/cli/`, and is re-recorded after `main` is merged in.
- `test/fixtures/cli/golden/` holds the same outputs for Parts 1 and 2, which `test/cli.test.js` compares byte for byte (SC-001).
- Part 1 uses no sidecar, so every command runs on `DEFAULT_ARCH`.
- Part 2 uses `test/fixtures/cli/billing.arch`, written for this walkthrough, with one deliberate mistake.

## Part 1: no sidecar

### Home view (real)

```
$ archline-axi billing.dsl
description: Architecture from an eventline model
model: billing.dsl
arch: "(none, using the default)"
style: eda event-sourced monolith

counts:
  nodes: 8
  edges: 12
  errors: 0
  warnings: 0
  infos: 0

next_step[4]:
  - Run `archline-axi draft billing.dsl > billing.arch` to start the architecture text
  - Run `archline-axi graph billing.dsl` to list nodes and edges
  - Run `archline-axi metrics billing.dsl` for the headline numbers
  - Run `archline-axi export billing.dsl -o billing.json` to open it in archline's app
```

Exit 0.

### draft (real)

`draft` prints `DEFAULT_ARCH` with the mode swapped in, whatever the model holds; the model is only checked to translate.

```
$ archline-axi draft billing.dsl
arch 1
uses style, deploy, data, ops, flow

style eda event-sourced monolith

$ archline-axi draft billing.dsl --mode request-response
arch 1
uses style, deploy, data, ops, flow

style request-response event-sourced monolith

$ archline-axi draft billing.dsl --mode rpc
error: unknown mode 'rpc'
help[1]:
  - Use --mode eda or --mode request-response

$ archline-axi draft billing.dsl -f json
{
  "arch": "arch 1\nuses style, deploy, data, ops, flow\n\nstyle eda event-sourced monolith\n"
}
```

The `rpc` run exits 2, checked against `MODES` before the model is read.

### check (real)

```
$ archline-axi check billing.dsl
check: 0 finding(s) in (none, using the default)

findings: 0 results
```

Exit 0.

### graph (real)

```
$ archline-axi graph billing.dsl
nodes[8]{id,role,label,detail}:
  "b:api-1",api,API Server,
  "b:store",store,Event Store,
  "el:actor:customer",actor,Customer,
  "el:actor:admin",actor,Admin,
  "el:read-model:billing.invoicestatus",read-model,InvoiceStatus,
  "el:read-model:billing.overdueinvoices",read-model,OverdueInvoices,
  "el:worker:reminder-sender",worker,reminder-sender,
  "el:worker:mailer",worker,mailer,

edges[12]{from,to,label}:
  "b:api-1","b:store",append
  "b:api-1","b:store",query
  "el:actor:customer","b:api-1",openInvoice
  "el:actor:admin","b:api-1",refundInvoice
  "b:store","el:read-model:billing.invoicestatus",project
  "b:api-1","el:read-model:billing.invoicestatus",query
  "b:store","el:read-model:billing.overdueinvoices",project
  "b:api-1","el:read-model:billing.overdueinvoices",query
  "b:api-1","el:worker:reminder-sender",schedule
  "el:worker:reminder-sender","b:api-1",sendReminder
  "b:store","el:worker:mailer",invoice-opened
  "el:worker:mailer","b:api-1",sendInvoiceEmail
```

### metrics (real)

```
$ archline-axi metrics billing.dsl
metrics:
  burst: null
  availability: 99.9
  responseTime: null
  traffic: 20 rps
  zones: 0
  services: 1
  replicas: 0
  hasCache: false
  hasQueue: false
  components: 8
```

## Part 2: with a sidecar

The `billing.arch` written for this walkthrough; line 9 names a read model the model lacks, on purpose.

```
arch 1
uses style, deploy, data, ops, flow

style eda event-sourced microservices
target 99.95%
cache OverdueInvoices redis ttl 5m
C: openInvoice (200 rps, burst x3) -> <200ms p99 | PC/EC idempotent(accountId)
Q: InvoiceStatus (2k rps) -> <50ms p99 | PA/EL
cache Invoices redis
```

### Home view (real)

```
$ archline-axi billing.dsl
description: Architecture from an eventline model
model: billing.dsl
arch: billing.arch
style: eda event-sourced microservices

counts:
  nodes: 14
  edges: 18
  errors: 0
  warnings: 1
  infos: 1

next_step[4]:
  - Run `archline-axi check billing.dsl` to see the 2 finding(s)
  - Run `archline-axi graph billing.dsl` to list nodes and edges
  - Run `archline-axi metrics billing.dsl` for the headline numbers
  - Run `archline-axi export billing.dsl -o billing.json` to open it in archline's app
```

### check (real)

```
$ archline-axi check billing.dsl
check: 2 finding(s) in billing.arch

findings[2]{severity,rule,message,line}:
  info,unprofiled,"Sized from the default (20 rps): refundInvoice, OverdueInvoices",
  warn,unknown-reference,"Invoices is not a read model of the imported model. The imported model's read models: InvoiceStatus, OverdueInvoices",9
```

Exit 0, since neither is an error.

The same in text and JSON (real, JSON cut after the first finding):

```
$ archline-axi check billing.dsl -f text
check: 2 finding(s) in billing.arch

findings:
severity: info, rule: unprofiled, message: Sized from the default (20 rps): refundInvoice, OverdueInvoices, line: 
severity: warn, rule: unknown-reference, message: Invoices is not a read model of the imported model. The imported model's read models: InvoiceStatus, OverdueInvoices, line: 9

$ archline-axi check billing.dsl -f json
[
  {
    "severity": "info",
    "rule": "unprofiled",
    "namespace": "arch",
    "tier": "extension",
    "message": "Sized from the default (20 rps): refundInvoice, OverdueInvoices",
    "category": "sizing",
    "source": {
      "file": null,
      "line": null,
      "endLine": null
    }
  },
  {
    "severity": "warn",
    "rule": "unknown-reference",
    "namespace": "arch",
    "tier": "extension",
    "message": "Invoices is not a read model of the imported model. The imported model's read models: InvoiceStatus, OverdueInvoices",
    "category": "references",
    "source": {
      "file": null,
      "line": 9,
      "endLine": 9
    }
  }
]
```

`source.file` is null because `parseArch` does not know the file, and the JSON prints the diagnostics unchanged.

### graph (real)

```
$ archline-axi graph billing.dsl
nodes[14]{id,role,label,detail}:
  "b:api-1",api,API Gateway,API gateway · 2.2k rps
  "b:bus",bus,Event Bus,
  "b:svc-core",microservice,Core Service,service · 0 rps
  "b:svc-core/store",store,Core Event Store,
  "el:microservice:billing",microservice,Billing Service,service · 220 rps
  "el:microservice:billing/store",store,Billing Event Store,
  "el:actor:customer",actor,Customer,
  "el:actor:admin",actor,Admin,
  "el:read-model:billing.invoicestatus",read-model,InvoiceStatus,read model · 2k rps
  "el:read-model:billing.overdueinvoices",read-model,OverdueInvoices,read model · 20 rps
  "el:worker:reminder-sender",worker,reminder-sender,
  "el:worker:mailer",worker,mailer,
  "dc:redis",read-cache,Redis,
  "r:health",health,Health Checks / Failover,target 99.95%

edges[18]{from,to,label}:
  "b:svc-core","b:svc-core/store",query
  "b:svc-core/store","b:bus",publish
  "b:api-1","el:microservice:billing","openInvoice, refundInvoice"
  "el:microservice:billing","el:microservice:billing/store",query
  "el:microservice:billing/store","b:bus",publish
  "el:actor:customer","b:api-1",openInvoice
  "el:actor:admin","b:api-1",refundInvoice
  "el:microservice:billing/store","el:read-model:billing.invoicestatus",project
  "b:api-1","el:microservice:billing",query
  "el:microservice:billing","el:read-model:billing.invoicestatus",query
  "el:microservice:billing/store","el:read-model:billing.overdueinvoices",project
  "b:api-1","el:worker:reminder-sender",schedule
  "el:worker:reminder-sender","b:svc-core",sendReminder
  "b:bus","el:worker:mailer",invoice-opened
  "el:worker:mailer","b:svc-core",sendInvoiceEmail
  "el:microservice:billing","el:microservice:billing/store",append
  "el:read-model:billing.overdueinvoices","dc:redis","fill, ttl 5m"
  "el:microservice:billing","dc:redis",query
```

The `Core Service` and its store hold `sendReminder` and `sendInvoiceEmail`, which the model calls from policies but no context declares; that is the engine's behavior today, not something archline-axi adds.

### metrics (real)

```
$ archline-axi metrics billing.dsl
metrics:
  burst: up to 3x
  availability: 99.95
  responseTime: null
  traffic: 2.2k rps
  zones: 0
  services: 2
  replicas: 0
  hasCache: true
  hasQueue: false
  components: 14
```

`-f text` prints an object on one line, as `lib/output.js` does (real):

```
$ archline-axi metrics billing.dsl -f text
metrics:
burst: up to 3x, availability: 99.95, responseTime: , traffic: 2.2k rps, zones: 0, services: 2, replicas: 0, hasCache: true, hasQueue: false, components: 14
```

### export (real)

```
$ archline-axi export billing.dsl -o billing.json
export:
  wrote: billing.json
  format: 7

$ archline-axi export billing.dsl -o billing.json -f json
{
  "wrote": "billing.json",
  "format": 7
}
```

The file starts `{"version":7,"arch":"arch 1\nuses style, deploy, data, ops, flow\n\nstyle eda event-sourced microservices\n...`, has `positions: {}` and `history: []`, carries no generated id or timestamp, and opens again through `decodeDocument` (checked).

### rules (real)

One row per entry of `RULES`; this run had 26.

```
$ archline-axi rules
rules[26]{id,severity,category,title}:
  unknown-reference,warn,references,A line names something the model does not have
  scale-ignored,warn,sizing,A fixed count for something that runs on functions
  scale-below-target,warn,availability,A fixed count is too low for the availability target or the zones
  shard-field-missing,warn,data,A read model is not looked up by the shard key of its store
  function-connections,warn,data,Functions write to a relational store
  relay-unused,warn,data,An outbox relay is chosen for a store that has none
  relay-unwritten,warn,data,An outbox relay is chosen for a store nothing writes
  event-unrecorded,warn,data,A read model or worker hears an event that nothing records
  read-model-unfed,warn,data,A read model lists no events
  name-ambiguous,warn,references,A plain name that several contexts have
  tenant-shard,warn,tenancy,Tenants share a store that is sharded by something else
  tenant-lookup,warn,tenancy,A read model can be read without naming the tenant
  timeout-missing,warn,failure,An operation handles failure but has no timeout
  failure-undecided,warn,failure,What happens on failure is missing or contradicts itself
  timeout-over-slo,warn,failure,A timeout is longer than the promised response time
  fail-open-strict,warn,failure,An operation that must be exact carries on without its answer
  limit-below-load,warn,failure,A rate limit is lower than the expected load
  dead-letter-missing,info,failure,Queued commands have nowhere to go when they keep failing
  undo-missing,warn,workflows,A workflow across services cannot be taken back
  workflow-ignored,warn,workflows,A workflow line names a command that starts no workflow
  query-consistency,warn,consistency,"A query must be current, but its read model lags"
  stale-copy,warn,consistency,"A query must be current, but has a cache, a CDN or replicas"
  read-capacity,warn,sizing,A query needs more nodes than it has
  idempotency-missing,warn,consistency,A queued command cannot tell repeats apart
  scale-below-load,warn,sizing,A fixed count is too low for the load
  unprofiled,info,sizing,Operations are sized from the default load
```

## Part 3: errors and edges

### A `.arch` with an error (real)

With `billing.arch` replaced by:

```
arch 1
style eda nosuch monolith
zones 9
```

```
$ archline-axi billing.dsl
description: Architecture from an eventline model
model: billing.dsl
arch: billing.arch
style: eda event-sourced monolith

counts:
  nodes: null
  edges: null
  errors: 1
  warnings: 0
  infos: 0

next_step[1]:
  - Run `archline-axi check billing.dsl` to see the 1 finding(s)

$ archline-axi check billing.dsl
check: 1 finding(s) in billing.arch

findings[1]{severity,rule,message,line}:
  error,parse,"\"nosuch\" is not a style value. Use: eda, request-response, event-sourced, state, monolith, microservices, serverless",2

$ archline-axi graph billing.dsl
error: line 2: "nosuch" is not a style value. Use: eda, request-response, event-sourced, state, monolith, microservices, serverless
help[1]:
  - Run `archline-axi check billing.dsl` to see every finding
```

Exit codes: 0, 1, 1.
The parser stops at the first error, so line 3 is not reported until line 2 is fixed.
`style` shows the defaults because the text's own style line is the broken one.

### An error only the model reveals (real)

`C:` must name a command, and only the model says `InvoiceStatus` is a read model.
With `billing.arch` replaced by:

```
arch 1
C: InvoiceStatus (10 rps)
```

```
$ archline-axi check billing.dsl
check: 2 finding(s) in billing.arch

findings[2]{severity,rule,message,line}:
  info,unprofiled,"Sized from the default (20 rps): openInvoice, refundInvoice, InvoiceStatus, OverdueInvoices",
  error,parse,"InvoiceStatus is a read model; write Q: InvoiceStatus",2

$ archline-axi graph billing.dsl
error: line 2: InvoiceStatus is a read model; write Q: InvoiceStatus
help[1]:
  - Run `archline-axi check billing.dsl` to see every finding
```

Exit 1 for both.
`decodeDocument` on its own accepts this text, which is why the spec gates every command on `parseArch` with the model's names (FR-016).

### A folder model (real)

A folder `shop2/` holding only `billing.dsl`:

```
$ archline-axi shop2
description: Architecture from an eventline model
model: shop2
arch: "(none, using the default)"
style: eda event-sourced monolith

counts:
  nodes: 8
  edges: 12
  errors: 0
  warnings: 0
  infos: 0

next_step[4]:
  - Run `archline-axi draft shop2 > shop2/shop2.arch` to start the architecture text
  - Run `archline-axi graph shop2` to list nodes and edges
  - Run `archline-axi metrics shop2` for the headline numbers
  - Run `archline-axi export shop2 -o shop2.json` to open it in archline's app
```

With Part 2's `billing.arch` added, run from inside the folder as `.` (real):

```
$ archline-axi .
description: Architecture from an eventline model
model: .
arch: billing.arch
style: eda event-sourced microservices

counts:
  nodes: 14
  edges: 18
  errors: 0
  warnings: 1
  infos: 1

next_step[4]:
  - Run `archline-axi check .` to see the 2 finding(s)
  - Run `archline-axi graph .` to list nodes and edges
  - Run `archline-axi metrics .` for the headline numbers
  - Run `archline-axi export . -o shop2.json` to open it in archline's app
```

The export file is named after `path.basename(path.resolve('.'))`.
The same folder with a second `ops.arch`:

```
$ archline-axi .
error: . has 2 .arch files (billing.arch, ops.arch); keep one
```

Exit 1.
A folder with no `.dsl` file prints `load`'s own `error: No .dsl files in <folder>` and exits 1.

### No argument (real)

```
$ archline-axi
models[1]{file,arch}:
  billing.dsl,billing.arch

next_step[1]:
  - Run `archline-axi billing.dsl` to see its architecture
```

With a second model `other.dsl` and still one `*.arch`:

```
$ archline-axi
models[2]{file,arch}:
  billing.dsl,billing.arch
  other.dsl,

next_step[2]:
  - Run `archline-axi billing.dsl` to see its architecture
  - Run `archline-axi .` to read every .dsl file here as one model
```

With two `*.arch` files the second hint is left out, since `.` would be refused.
In a folder with no model:

```
$ archline-axi
models: 0 results

next_step[1]:
  - Run `archline-axi <model.dsl>` with a path to an eventline model
```

Exit 0 for all three.

### An empty model (real)

```
$ archline-axi graph empty.dsl
nodes[2]{id,role,label,detail}:
  "b:api-1",api,API Server,
  "b:store",store,Event Store,

edges[2]{from,to,label}:
  "b:api-1","b:store",append
  "b:api-1","b:store",query
```

### An `@arch` annotation the translation refuses (real)

A read model carrying `@arch.cache(nosuch)`:

```
$ archline-axi a.dsl
error: Write @arch.cache, @arch.cache(redis), @arch.cache(ttl=5m) or @arch.cache(redis, ttl=5m); the engines are redis, memcache and bergcache (line 3)
```

Exit 1, a `BusinessError` from `importEventlineDsl`.

### Bad invocations (real)

```
$ archline-axi --version
0.1.0

$ archline-axi -v
0.1.0

$ archline-axi check billing.dsl --bogus
error: unknown option '--bogus'
help[1]:
  - "Valid flags for check: -f, --format <toon|json|text>; -h, --help"

$ archline-axi grpah billing.dsl
error: unknown command 'grpah'
help[1]:
  - "Commands: draft, check, graph, metrics, rules, export, help"

$ archline-axi graph billing.dsl -f yaml
error: unknown format 'yaml'
help[1]:
  - "Use -f toon, -f json or -f text"

$ archline-axi missing.dsl
error: cannot read missing.dsl: ENOENT
```

Exit codes: 0, 0, 2, 2, 2, 74.
`grpah` is not a path and has no separator or `.dsl`, so it is an unknown command; `missing.dsl` ends in `.dsl`, so it is a path that cannot be read.

### A model that does not parse (real)

`load` throws the parser's `ParseError` with a numeric `line`; archline-axi prints it as eventline-axi does:

```
$ archline-axi broken.dsl
error: parse failed: Unexpected "oops". A statement starts with system, context, actor, service, worker, boundary, view or readmodel, "actor -> command(...)", "event { ... }", "from [ReadModel] -> worker -> command()", "every 5 minutes", "policy Name = ...", "event name { fields }", or "flow Name { step, step }" (line 2)
```

Exit 1.
