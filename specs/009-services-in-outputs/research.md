# Research: services in outputs

## R1: One table or two

- **Decision**: one table with `kind`, chosen by the captain; JSON stays an array of rows.
- **Rationale**: existing `actors -f json` consumers keep working; new fields and rows are additive.

## R2: Attribute string

- **Decision**: `key: value` pairs in declaration order joined by `, `; a bare attribute is `key: true`; a string in every format.
- **Rationale**: service attributes are free-form; one string keeps the table fixed-width until #91 adds `team`.

## R3: Counts header

- **Decision**: `counts[${entries.length}]:` instead of the literal.
- **Rationale**: the literal would go stale again the next time a count is added.

## R4: Version

- **Decision**: 1.11.0, release note in the PR.
- **Rationale**: additive output change.
