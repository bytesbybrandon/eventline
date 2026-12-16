# Research: lagging-guard

## R1: Detecting that a guard uses a read

- **Decision**: whole-word match of the alias, or of the read model name when there is no alias, with letters, digits, `_` and `-` as word characters; `default` branches have no guard and the `always` edge is not a branch, so neither counts.
- **Limit**: a guard that does not name the read, such as `shortUrlExists`, is not caught; the language reference says so.
- **Rationale**: guards are free text; the alias is how the language names a read's values (`tierLimit.limit`, `dedup.seen`).
- **Alternatives considered**: matching read model field names; rejected because field names collide with parameters.

## R2: Telling reference data from protected data

- **Decision**: a read is reference data when every guard that uses it also names, by name or alias as a whole word, an event read in `on [...]` (for example `count(request-logged) >= tierLimit.limit`), or when no guard uses it.
- **Rationale**: then the rule is enforced by the events; the read model only parameterizes it.
- **Alternatives considered**: an annotation such as `@reference`; rejected as new syntax nobody asked for, and `@accept` already covers exceptions.

## R3: Where the finding is reported and how it reads

- **Decision**: on the command's line, like `freshness`: `Command "X" decides "<guard>" from read model "R", which may lag its events, so two requests can both pass. Read the events with a * fact in on [...] and branch on count(...), or mark the read @strong if R is updated in the same write`.
- **Rationale**: FR-003; the command line is where `@accept` attaches.

## R4: The webhook example

- **Decision**: `ingestCharge` reads `on [invoice-issued(invoiceId), payment-captured*(stripeEventId) as sameDelivery, payment-captured*(invoiceId) as forInvoice]` and branches `--[count(sameDelivery) > 0]-->` duplicate ignored, `--[count(forInvoice) > 0]-->` already captured, `--[default]-->` captured.
  Verified: it parses and gains no finding under any rule set; it drops two `translation-no-dedupe` hints and an `unsourced-view-field` that the old version raised.
  `WebhookDedupView` and the "dedup unavailable" fallback variant are removed: the decision reads events, so there is no separate dedup check to be unreachable.
  `PaymentStatusView`, the boundary, the fraud policy and the outside actor stay.
- **Rationale**: the captain chose to fix the example to read events; a fallback that captures when the duplicate check is down contradicts exactly-once.
- **Consequences**: the practice prompt drops its "dedup-down" requirement and the "duplicate" requirement no longer covers `WebhookDedupView`; the two tests that used the example's second variant move to inline models; the docs copy in `docs/EXAMPLES.md` follows; the golden is regenerated.
- **Alternatives considered**: keep the fallback with `@accept`; rejected because it teaches the unsafe path.

## R6: Docs that contradict the rule

- **Decision**: correct `count < tier.limit` and `request-count < tier.limit` in `docs/GLOSSARY.md` (138, 139) and `docs/INTERVIEW_SIMULATION.md` (61, 69, 529, 537) to `count(request-logged)`; replace the `from [Existing(id) @optional]` duplicate-check line in `docs/LANGUAGE.md` with a pointer to Absence checks.
- **Rationale**: the reviewer's prototype flagged them; they are imprecise, and the language reference must not teach what the rule warns about.

## R7: Release

- **Decision**: 1.10.0, with a release note that `lagging-guard` can warn on existing models.
