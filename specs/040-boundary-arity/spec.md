# Feature Specification: Check boundary invocation arity against its declaration

**Feature Directory**: `specs/040-boundary-arity`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #66 (https://github.com/bytesbybrandon/eventline/issues/66): a command can name a two-key boundary with no key arguments, `boundary Order(orderId, tenantId)` then `user -> place(id) in Order()`, and still validate without any boundary finding; too many arguments are also accepted. Report that the boundary requires two key arguments but the command supplies zero, and keep zero-parameter boundary declarations and matching uses valid. Resolve the boundary definition and compare a nesting-aware argument list with its declared keys; do not compare argument variable names, because positional expressions can legitimately differ. Cover zero, missing, extra and nested-expression arguments, then apply context resolution from #51 when it exists."

## Reproduction on main (2026-12-16, eventline-axi 1.20.0 at `910ae31`)

```eventline
boundary Order(orderId, tenantId)
user -> place(id) in Order() --[default]--> [order-placed { id }]
user -> ship(id) in Order(id, t, extra) --[default]--> [order-shipped { id }]
user -> pay(id) in Order(f(id, t), t) --[default]--> [order-paid { id }]
```

- `parse` keeps the declaration as `params: ["orderId", "tenantId"]` and each binding as `{ name: "Order", args }` with `args` `""`, `"id, t, extra"` and `"f(id, t), t"`.
- `validate` exits 0 with only `command-inputs` and `unknown-actor` information findings for each command; nothing mentions the key count.
- The board draws one `Order` group and, since #67, each command's sub-label states its own binding (`in Order()`, `in Order(id, t, extra)`, `in Order(f(id, t), t)`), so the diagram already draws only what the model states.
- The only boundary check today is `unknown-boundary` in `placementIssues` (`lib/rules/core.js`), which matches the name and ignores the arguments.
- The parser already splits a declaration's keys with `splitTop` (`lib/parser.js`), which splits on top-level commas only, ignores commas inside `()`, `[]`, `{}` and strings, and drops empty parts.
- Every complete model among the tracked `.dsl` files and `eventline` blocks in Markdown (32 models) binds each boundary with as many arguments as it declares keys, so no tracked model gains a finding.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Catch a binding with the wrong number of keys (Priority: P1)

A modeler binds a command to a boundary with fewer or more key arguments than the boundary declares, and `validate` tells them, naming the boundary, the declared count and the supplied count.

**Why this priority**: a binding with the wrong key count states a consistency scope the model never defined, which is the core gap the issue reports.

**Independent Test**: Validate the reproduction model and check that `place` and `ship` each get one finding and `pay` gets none.

**Acceptance Scenarios**:

1. **Given** `boundary Order(orderId, tenantId)` and `user -> place(id) in Order()`, **When** the model is validated, **Then** one finding on the command's line says that boundary `Order` takes 2 key arguments and the command supplies 0.
2. **Given** the same boundary and `in Order(id)`, **When** validated, **Then** the finding says 2 and 1.
3. **Given** the same boundary and `in Order(id, t, extra)`, **When** validated, **Then** the finding says 2 and 3.
4. **Given** the same boundary and `in Order(f(id, t), t)` or `in Order([a, b], "x, y")`, **When** validated, **Then** there is no arity finding, because commas inside brackets and strings do not separate arguments.
5. **Given** `in Order(tenantId, orderId)` or `in Order(a, b)`, **When** validated, **Then** there is no arity finding, because argument names are never compared with key names.

---

### User Story 2 - Keep keyless and matching boundaries valid (Priority: P1)

A modeler who declares a boundary with no keys and binds it with empty parentheses, or binds any boundary with the declared number of arguments, sees no new finding.

**Why this priority**: the issue requires that zero-parameter declarations and matching uses stay valid, and every tracked model must keep validating as it does on main.

**Independent Test**: Validate `boundary Global()` with `user -> reset() in Global()` and every tracked example, and compare findings with main.

**Acceptance Scenarios**:

1. **Given** `boundary Global()` and `in Global()`, **When** validated, **Then** there is no arity finding.
2. **Given** `boundary Global()` and `in Global(id)`, **When** validated, **Then** the finding says 0 and 1.
3. **Given** every tracked example and docs model, **When** validated, **Then** the findings equal main's.

---

### Edge Cases

- A binding to an undeclared boundary (`in Ghost(x)`) keeps only its `unknown-boundary` error and gets no arity finding, since there is no declaration to count against.
- Whitespace inside the parentheses never changes the count: `in Order( a , b )` is two arguments.
- An empty slot, such as `in Order(id, )` or `in Order(, t)`, is counted as the parser counts a declaration's keys. [NEEDS CLARIFICATION: Q4, how an empty argument slot counts]
- One boundary name declared more than once with different key counts. [NEEDS CLARIFICATION: Q3, which declaration a binding is counted against]
- A shared command (#62) declared twice with different bindings: each declaration's binding is checked on its own line.
- Contexts (#51) are not implemented: boundary names are global today, so a binding is counted against the declarations of that name anywhere in the model; when #51 scopes names to their context, the lookup follows that scoping, which is #51's work.

## Clarifications

### Session 2026-12-16

- Pending owner answers to Q1 to Q4 below.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `validate` MUST report a finding when a command's `in Name(args)` binding to a declared boundary supplies a different number of arguments than the boundary declares keys. [NEEDS CLARIFICATION: Q1, severity; Q2, rule id]
- **FR-002**: The argument count MUST split the binding's `args` text the same way the parser splits a declaration's keys (`splitTop`): on top-level commas only, never inside `()`, `[]`, `{}` or a string. [NEEDS CLARIFICATION: Q4, whether an empty slot counts]
- **FR-003**: The check MUST compare counts only and MUST NOT compare argument text with key names.
- **FR-004**: A boundary declared with no keys and bound with empty parentheses MUST stay valid, and a matching count MUST produce no finding.
- **FR-005**: The finding MUST name the command, the boundary, the declared key count and the supplied argument count, and sit on the command's line, such as `Command "user -> place" binds boundary Order with 0 key arguments, but boundary Order(orderId, tenantId) declares 2`.
- **FR-006**: A binding to an undeclared boundary MUST keep only its `unknown-boundary` finding.
- **FR-007**: The rule MUST be added to `lib/rules/catalogue.js` with a counterexample and a corrected example, and `docs/RULES.md` regenerated with `node scripts/build-rules-doc.js`.
- **FR-008**: `docs/LANGUAGE.md` MUST state, in "Primitive 4: Boundaries", that a binding gives one argument per declared key, in order, as any expression; and the grammar's `"in" boundary_name "(" key ")"` MUST allow a list of keys, including none.
- **FR-009**: The board, the exports and every listing MUST stay unchanged; #67 already draws each stated binding.
- **FR-010**: The changed rule function in `lib/rules/core.js` is P0: it MUST keep its budget block, and the PR MUST show `node scripts/bench.js` before and after; `site/eventline.js` MUST stay under 60,000 bytes gzip.

### Key Entities

- **Boundary declaration**: `boundary Order(orderId, tenantId)`, kept as `{ name, params }` in `model.boundaries`; `params.length` is its key count.
- **Boundary binding**: a command's `in Order(...)`, kept as `{ name, args }` in `command.boundary`; its argument count is the number of parts `splitTop(args)` returns.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's reproduction validates with exactly one arity finding, on `place`, saying 2 and 0.
- **SC-002**: Tests cover zero, missing, extra, nested-expression, string-with-comma, reordered-names, keyless, undeclared and shared-command bindings.
- **SC-003**: Every tracked example, docs model and guarantee golden validates with the same findings as on main.
- **SC-004**: `npm test` passes, the bench shows no regression in the check column, and the bundle stays under budget.

## Assumptions

- The board's `Order()` label is correct as drawn, since it is what the model states; the fix is a validation finding, not a diagram change.
- Command arity in policy rules (`=> place(id)`) is a different question and out of scope.
- Context-scoped lookup waits for #51.

## Open questions for the owner

- **Q1 Severity.** (A, recommended) `error`, like `unknown-boundary`: the binding names a consistency scope the model does not define, and an error makes `validate` exit non-zero. (B) `warn`: flags it but keeps exit 0, gentler for existing private models.
- **Q2 Rule id.** (A, recommended) a new rule `boundary-arity` in the `boundary` category of the core profile, so it can be accepted or documented on its own. (B) extend `unknown-boundary` with a second message, no new rule id.
- **Q3 Repeated declarations.** A boundary name may be declared more than once today, with no finding. (A, recommended) the binding is valid when it matches the key count of any declaration of that name, and the finding lists the declared counts when none matches; #51 later narrows this to the context's own declaration. (B) count against the first declaration only. (C) skip the check when declarations disagree.
- **Q4 Empty slots.** (A, recommended) count as the parser counts declaration keys: `splitTop` drops empty parts, so `in Order(id, )` counts 1 and is caught only when the declared count differs. (B) count every top-level comma-separated slot, so an empty slot is a supplied but blank argument and gets its own message.
