# Data Model: frontline engine and CLI, the first end-to-end slice

Every entity is plain data computed from one `parse` result and its `front` overlay; nothing is stored.
`line` and `endLine` are model lines; every citation renders as `<basename>:<line>` or `<basename>:<line>-<endLine>`.

## Screen

- `name`: the ui trigger's `name`, or `<ReadModel>Screen` / `<Command>Screen` when suggested.
- `stated`: true from a ui trigger, false when suggested.
- `actors`: the declared actor names of its commands, matched without regard to case (contract 1.1 rule 10); empty when it offers no command.
- `parts`: its parts in model line order.
- `gaps`: screen-level gaps.
- `copy`: for a suggested screen, one `@trigger(type=ui, name="<Screen>", part="<element>")` line per element, in part order.
- Validation: a stated screen's name is one of the distinct ui trigger names; stated screens are ordered by their first trigger's line, then suggested screens by their read model's or command's line.

## Command part

- `name`, `actor`, `planned` (from `@planned`), `label` (the trigger's `part` and `route`, joined by " · "; absent when suggested).
- `inputs`: `{ name, type, optional }` for each parameter not supplied by a read model key on the screen; type "type not stated" when absent.
- `keyedBy`: parameters supplied by a read model key on the screen.
- `refusals`: `{ code, reason, line, message, messageLine }` per `reject` branch; `message` null when the overlay has none.
- `success`: a gap when the command has no `@returns` and the screen has no read model, else none.
- `gaps`: an input typed `id` that nothing on the screen supplies.

## Read model part

- `name`, `key` (its parameters), `fields` (`{ name, type }` from its shape, type from a simple `expr` such as `text`, `id`, `number` or a `count(...)` shown as "count").
- `returns`: `one`, `list`, `page` or null (no `@query`).
- `states`: loading (convention) always; not found (convention) when `one`; empty and, for `page`, next and previous controls when `list` or `page`; "not caught up yet" when `@update(async)`.
- `empty`: the `@front.empty` text, or null.
- `gaps`: "one, list or page not stated" when `returns` is null; "who reads it not stated" when its screen has no actor; "also read by a timer policy (:N): meant for people?" when a policy's `from` names it.

## No-screen entry

- A command run by a worker or policy (`policies[].rules[].command`), with its worker and its trigger (schedule or event) and the policy's lines; or a command whose triggers are all endpoint, cli or agent.

## Coverage item

- `id`: one of `unoffered-command`, `unshown-read-model`, `unmessaged-refusal`, `list-without-empty`, `stale-front-fact`, in this order (checks 1 to 5).
- `entries`: the elements found, each with its line and the words its sentence needs.
- `note`: the extra sentence, such as check 3's "reported under item 1" line.
- `empty`: the text printed when `entries` is empty ("none", or check 4's "nothing to check, since no read model says returns=list or page").

## front overlay

- Element facts keyed by the kernel's element key: `command:<name>` → `{ message: { CODE: text } }`, `view:<name>` → `{ empty: text }`, each with its source line.
- State: built fresh per run; a malformed annotation gives a `front` finding and no fact.
