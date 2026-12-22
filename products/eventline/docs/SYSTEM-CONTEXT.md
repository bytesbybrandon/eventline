# System Context

Declare the system's external dependencies, constraints, and data classification.
This is the "why" behind the numbers in your model.

---

## Syntax

```text
system SystemName {
  external: service-name (role), service-name (role)
  data-classification: classification
  constraint: description
}
```

**Attributes** (all optional, but at least one is recommended):

| Attribute | Values | Meaning |
|---|---|---|
| `external` | `name (role)` | External services this system depends on |
| `data-classification` | `pii`, `pci`, `phi`, `public`, `internal` | Data sensitivity level |
| `constraint` | free text | Hard constraints (e.g., "must run on-prem", "GDPR compliant") |

---

## Examples

```text
system RateLimiterAPI {
  external: stripe (payment-gateway), sentry (monitoring)
  data-classification: pii
}
```

```text
system PaymentProcessor {
  external: stripe (payment), paypal (payment), twilio (sms)
  data-classification: pci
  constraint: must support 3DSecure fallback
}
```

---

## Why This Matters

System context turns arbitrary numbers into grounded decisions:

- **External dependencies** imply failure modes.
  If `stripe` is down, what happens to `processPayment`?
- **Data classification** affects encryption, access control, and audit requirements.

---

## External Dependencies

Every `external` declaration is a potential failure point.
When you list one, you should also model its failure mode:

```text
system PaymentAPI {
  external: stripe (payment)
}

// If Stripe is down:
stripe-webhook-timeout { invoiceId }
  --[timeout > 5s]--> [
    payment-deferred { invoiceId, reason: "stripe_unavailable" }
  ]
```

If you declare an external dependency but never model its failure, that's a gap.

---

## Data Classification

Data classification affects encryption, access control, and retention:

```text
system HealthRecords {
  data-classification: phi
}

// PHI requires:
// - Encryption at rest and in transit
// - Audit logging on all access
// - Retention policies (e.g., 7 years)
// - Access limited to minimum necessary
```

If you declare `data-classification: pii` or `pci`, your model should have corresponding guards, encryption annotations, or access controls.
If it doesn't, that's a gap.

---

## Anti-Patterns

### ❌ Context Without Consequences

```text
// Bad: declared external dependency, never referenced
system PaymentAPI {
  external: stripe (payment)
}

// ... 50 lines of DSL later, no mention of Stripe failure mode ...
```

If you declare it, model it.
Otherwise the declaration is noise.

---

## In Interviews

Open with the system context:

> "Before I model the event flow, here's the system context: this is a rate limiter API. It depends on Stripe for payments and Sentry for monitoring. Data is PII."

This gives the interviewer the constraints you're working within, and it signals that you're thinking about the full system, not just the happy path.
