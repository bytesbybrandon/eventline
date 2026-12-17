# Actors and services

Declare who uses your domain and which of your own components act in it.
Actors make the "who can do what" question impossible to ignore.

---

## Syntax

```text
// fragment
actor Name
actor Name { attribute: value, ... }
service Name
service Name { attribute: value, ... }
```

The braces are optional.

**Actor attributes** (all optional):

| Attribute | Values | Meaning |
|---|---|---|
| `auth` | `none`, `session`, `oauth`, `mfa`, `api-key` | How the actor authenticates |
| `tier` | `free`, `pro`, `enterprise` | Access level or pricing tier |
| `scope` | comma-separated list | What data/actions the actor can touch |
| `rateLimit` | `X/min`, `X/hr` | Implicit rate limit on this actor's commands |

**Service attributes** (all optional):

| Attribute | Values | Meaning |
|---|---|---|
| `kind` | `api`, `worker`, `scheduler`, `gateway` | The sort of component the service is |
| `team` | any name | The team that owns the service |

---

## Actor, service or external

Pick one declaration for each thing that issues commands or reacts to events.

- Use `actor` for a person, or for an outside program that uses your system the way a person would, by calling its commands with its own credentials (a partner integration with an API key, for example).
- Use `service` for a component inside the system you are modeling, such as an internal service that issues commands or a worker that runs a policy.
- List a system you depend on, or one that pushes events into yours (such as a payment provider's webhook), in the `system` block's `external:` list; see [SYSTEM-CONTEXT.md](./SYSTEM-CONTEXT.md).

A `service` is always internal.
The language has no external service declaration.
A service's `team` is the team that owns it; a bare `team` or an empty `team:` counts as no team.
A service's `kind` is the sort of component it is: `api`, `worker`, `scheduler` or `gateway`.
Any other `kind` value gets a `service-kind` warning, and a bare `kind` or an empty `kind:` counts as no kind.
Any other service attribute is free text that nothing reads.

---

## Examples

```text
actor User { auth: session, tier: free|pro }
actor Admin { auth: oauth, mfa: required }
actor Visitor { auth: none }
actor PartnerApp { auth: api-key, scope: read }
service Billing { kind: api, team: payments }
```

---

## Services

A service is a component of your own system that issues commands or runs a policy.

```text
service Billing { kind: api, team: payments }
boundary Invoice(invoiceId)

billing -> issueInvoice(invoiceId) in Invoice(invoiceId)
  --[default]--> [invoice-issued { invoiceId }]
```

A service can also be the worker a policy names:

```text
service Mailer
event order-placed { orderId }

order-placed { orderId }
  -> mailer -> sendReceipt(orderId)
```

Declaring a service has five effects:

- A command it issues is attributed to the service, so the checks do not report it as an unknown actor.
- It appears as a service in the context, containers and dataflow diagrams, and in each region of the deployment diagram when it is a policy worker, with its kind and team under its name, such as `api, team payments`, or `service` when it has neither; a kind that is not allowed is not drawn.
- A policy worker with the same name, matched without regard to case, is drawn as that service in the containers, dataflow and deployment diagrams instead of as an anonymous worker, in one box that adds its schedule, such as `api, team payments, runs every 1 days`.
- Its `kind` is checked, and a value other than `api`, `worker`, `scheduler` or `gateway` gets a `service-kind` warning.
- It is listed by `eventline-axi actors` with the kind `service`, its team, its `kind` in the `component` column as written, and its other attributes, and counted and listed by `eventline-axi parse`.

A name that issues commands but is declared nowhere, such as `mailer` without `service Mailer`, is still reported as an unknown actor.
Declare it.

A worker a policy names can also be declared on its own, with `worker mailer { concurrency: 4 }`.
Write `service Mailer { kind: worker }` when the worker is a component of its own, which the containers, dataflow and deployment diagrams draw as a service.
Write `worker mailer` when it is a processor name you want to say things about, such as notes or operational facts, without making it a component of its own.
One name is not both: `worker mailer` with `service Mailer` or `actor mailer` is reported as `worker-kind-conflict`.
See [Workers](./LANGUAGE.md#workers).

---

## Why this matters

Actors are the entry point for every non-functional concern:

- **Authentication**: who is this, and how do they prove it?
- **Authorization**: what can this actor do, and what can't they?
- **Rate limiting**: does this actor have different limits than others?
- **Data isolation**: does `admin` see all users' data, or only their own?
- **Abuse patterns**: what does a malicious `visitor` look like next to a legitimate `user`?

Without actor declarations, commands like `user -> makeRequest()` hide these questions.
With actors, they are visible.

---

## Actors and commands

Every command has an implicit actor.
Declaring actors explicitly means you can:

1. **Audit coverage**: "Which actors can call `makeRequest`? Is it only `User`, or can `Admin` and `Visitor` too?"
2. **Spot missing auth**: "`Visitor -> viewPublicPage()` has no auth guard. Is that intentional?"
3. **Model escalation**: "Can a `User` become an `Admin`? What event triggers that transition?"

```text
actor User { auth: session, tier: free|pro }
actor Admin { auth: oauth, mfa: required }

user -> makeRequest(resourceId)
  --[count < tier.limit]--> [request-logged { resourceId }]
  --[default]--> reject RATE_LIMITED

admin -> makeRequest(resourceId)
  --[default]--> [request-logged { resourceId }]
```

Notice that `admin` has no rate limit.
That is a design decision worth naming.

---

## Actors and boundaries

Boundaries partition by keys.
Actors determine *who* operates within those partitions.

```text
boundary UserRateLimit(userId, currentMinute)
  @partition(shardKey="userId")

boundary AdminAudit(adminId, action)
  @partition(shardKey="adminId")
  @cost(writeRpsPeak=100)
```

Different actors, different boundaries, different scale assumptions.

---

## Anti-patterns

### ❌ Implicit actors

```text
// counterexample: who is "the caller"?
caller -> processPayment(invoiceId)
  --[default]--> [payment-processed { invoiceId }]
```

```text
// Good: explicit actor with auth model
actor User { auth: session, tier: pro }

user -> processPayment(invoiceId)
  --[default]--> [payment-processed { invoiceId }]
```

### ❌ One actor to rule them all

```text
// counterexample: everything is "user", whether admin, visitor or an internal service
actor User { auth: session }
```

```text
// Good: distinct actors with distinct capabilities, and internal components as services
actor User { auth: session, tier: free|pro }
actor Admin { auth: oauth, mfa: required }
actor Visitor { auth: none }
service Payments { kind: api, team: payments }
```

---

## In interviews

When you introduce actors, say:

> "Before I model the commands, I want to name the actors. This system has three: `User` (authenticated, tiered), `Admin` (MFA required), and `Visitor` (no auth). Each has different capabilities and rate limits."

This signals to the interviewer that you are thinking about auth, authorization, and abuse patterns from the start.
