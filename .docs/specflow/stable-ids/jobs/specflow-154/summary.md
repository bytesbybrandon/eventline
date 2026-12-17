# specflow run: stable-ids

- Process: sdd
- Request: Optional stable ids: &#x60;@id(...)&#x60; on every element


Target release: 1.22.
Labels: language, parser, rules.

## Problem

eventline elements have only names, so any tool that keeps data about an element has to key it by name.
Diagram positions, review comments, trace links and generated code all hang off that key.
Renaming &#x60;notification-worker&#x60; to &#x60;fanout-worker&#x60; then looks exactly like deleting one worker and adding another, so the tool drops everything attached to it.
A tool cannot safely guess that it was a rename.

archline, in development, is the first such tool, but the same problem hits any editor, review tool or code generator built on eventline.

## Proposal

Let an element state a stable id with &#x60;@id(...)&#x60;.
The id belongs to the element; the name stays the human label.
Renaming changes the name and keeps the id.
There is one syntax for every element: &#x60;@id(x)&#x60;.

&#x60;&#x60;&#x60;eventline
context Billing @id(billing) {
  boundary Invoice(invoiceId) @id(invoice)

  Customer -&gt; payInvoice(invoiceId) in Invoice(invoiceId) @id(pay-invoice)
    --[default]--&gt; [invoice-paid { invoiceId }]
}

actor Customer { auth: session } @id(customer)
service Stripe @id(stripe)
worker notification-worker @id(notifier)

event invoice-paid { invoiceId, amount } @id(invoice-paid)

view OpenInvoices(accountId) &#x3D; [invoice-paid] &#x3D;&gt; { invoiceId } @id(open-invoices)

policy NotifyOnPayment &#x3D; invoice-paid @id(notify-on-payment)
  -&gt; notification-worker -&gt; sendReceipt(invoiceId)

from [OpenInvoices] @id(chase-open-invoices) -&gt; reminder-worker -&gt; sendReminder(invoiceId)
&#x60;&#x60;&#x60;

The example writes &#x60;Customer&#x60; in both places so it is plain which element carries &#x60;@id(customer)&#x60;.
Writing &#x60;customer -&gt; payInvoice(...)&#x60; under &#x60;actor Customer&#x60; is also valid: commands match their actor without regard to case, as the examples do with &#x60;actor User&#x60; and &#x60;user -&gt; postTweet(...)&#x60;.

### Where &#x60;@id&#x60; goes

Annotations follow the element&#x27;s header.
For most elements the header includes its &#x60;{ ... }&#x60; block, because that block describes the element.
A context is the exception: its braces hold member statements, so its annotations go before &#x60;{&#x60;, next to its name.

| Element | Form | On 1.21.0 today |
|---|---|---|
| Command | &#x60;... in Boundary(...) @id(x)&#x60; | Parses; the value sits in &#x60;annotations.id&#x60; |
| Read model (&#x60;view&#x60;, &#x60;readmodel&#x60;) | &#x60;... &#x3D;&gt; { shape } @id(x)&#x60; | Parses; &#x60;annotations.id&#x60; |
| Boundary | &#x60;boundary Name(params) @id(x)&#x60; | Parses; &#x60;annotations.id&#x60; |
| Policy on an event or a timer | &#x60;&lt;trigger&gt; @id(x)&#x60; | Parses; &#x60;annotations.id&#x60; |
| Policy that starts from read models | &#x60;from [ReadModel] @id(x) -&gt; ...&#x60; | New: a parse error today, because this form takes no annotations at all |
| Event declaration with fields | &#x60;event name { fields } @id(x)&#x60; | Parses; &#x60;annotations.id&#x60; |
| Event declaration without fields | &#x60;event name @id(x)&#x60; | New: a parse error today, because the declaration form accepts only &#x60;@tags&#x60; after a bare name |
| Actor, service | &#x60;actor Name { attrs } @id(x)&#x60;, block optional | New: annotations after an actor or service are a parse error today |
| Context | &#x60;context Name @id(x) { ... }&#x60; | New: a parse error today |
| Worker | &#x60;worker Name { attrs } @id(x)&#x60; | New, with #155 |
| System, scenario | not proposed | |

Parser changes:

- Actors and services read annotations after the optional block and keep them in &#x60;annotations&#x60;, so &#x60;@note(...)&#x60; works there too.
- A context reads annotations between its name and &#x60;{&#x60;.
- An event declaration accepts annotations after a bare name, not only &#x60;@tags&#x60;.
- A policy that starts from read models reads annotations after its &#x60;from [...]&#x60; list.

No statement starts with &#x60;@&#x60;, so an annotation after an actor or service is never mistaken for the next statement.

An &#x60;id:&#x60; key inside an actor or service block, or an &#x60;id:&#x60; line in a context, is not an id.
It stays an ordinary attribute, as it is today.

&#x60;@id&#x60; on an emission (&#x60;--[default]--&gt; [invoice-paid { id } @id(x)]&#x60;) or on a fact (&#x60;on [invoice-paid @id(x)]&#x60;) is a parse error.
An event&#x27;s id lives on its declaration only.

### The id value

- Form: &#x60;[a-z][a-z0-9-]*&#x60;, at most 64 characters.
  Lowercase kebab case, so ids are easy to type and safe in file names, URLs and keys.
- Unique across the whole model, not per kind, so an id is never ambiguous when a tool refers to it.
- Stable: never change an id once other tools may have used it, and never reuse a deleted element&#x27;s id.
- Optional on every element.
  An element with no id is identified by its name, exactly as today.

### What counts as one element

Some elements are written in several places, so an id belongs to the element, not to the block:

- A command written in several blocks, by one actor or by several, is one command, as the board already draws it.
  Blocks of one command in the same context, or all outside any context, may each write the same &#x60;@id&#x60;.
  The same command name in two contexts is two commands.
- A boundary declared several times is one boundary, and the same rule applies.
- An actor or service declared twice under one name, matched without regard to case, is one element.
- Every policy statement is its own element, named or not.

### Not the board&#x27;s box id

The &#x60;id&#x60; field is the element&#x27;s stable id.
It is not a diagram box id such as &#x60;cmd:postTweet&#x60;, &#x60;pol:mailer&#x60; or &#x60;worker:mailer&#x60;, and the diagrams keep keying boxes by name.

## Model or API output

- Every element that can carry an id gets an &#x60;id&#x60; field holding the string, only when an id is written.
  When no id is written the field is absent, so the parse output of existing models does not change.
- The &#x60;@id&#x60; annotation is taken out of &#x60;annotations&#x60;, the way &#x60;@append&#x60; and &#x60;@returns&#x60; are.
- Actors, services and contexts gain &#x60;annotations&#x60;, present only when written.
- Event declarations are not in the JSON output; an event&#x27;s id appears on its entry in &#x60;events&#x60;, as &#x60;events[].declared.id&#x60;, next to the declared fields and tags.
- Tools read &#x60;command.id&#x60; rather than digging through &#x60;annotations&#x60;.

## Checks

| Check | Rule id | Severity | Profile | Example message |
|---|---|---|---|---|
| Malformed id | parse error | error | always | &#x60;&quot;Pay Invoice&quot; is not an id; use lowercase letters, digits and -&#x60; |
| &#x60;@id&#x60; written twice on one block | parse error | error | always | &#x60;@id is written more than once&#x60; (the wording of the existing written-twice errors) |
| &#x60;@id&#x60; on an emission or fact | parse error | error | always | &#x60;An event&#x27;s id goes on its declaration: event invoice-paid { ... } @id(...)&#x60; |
| Two elements share an id | &#x60;duplicate-id&#x60; | error | core | &#x60;id pay-invoice is used by command payInvoice (line 5) and policy PayLater (line 30)&#x60; |
| One element written with two different ids | &#x60;id-conflict&#x60; | error | core | &#x60;command payInvoice has two ids: pay-invoice (line 5) and pay (line 30)&#x60; |
| Some elements of a kind have ids, others do not | &#x60;id-coverage&#x60; | info | eventmodeling | &#x60;3 of 5 commands have no id&#x60; |

A shared id is an error: a tool given an ambiguous id cannot tell which element it means.
It is a &#x60;check&#x60; error, not a parse error, so a model with a shared id still parses and draws; whether it later joins the invariant tier (#160) is decided then.
The proposal had the coverage check &quot;info, off by default&quot;; eventline has no off-by-default setting, so it goes in the &#x60;eventmodeling&#x60; profile.

## Compatibility

- Fully optional: every model without &#x60;@id&#x60; parses and checks the same, with the same JSON output.
- A model that already writes &#x60;@id&#x60; on a command, read model, boundary, policy or event declaration parses on 1.21.0 with the value in &#x60;annotations&#x60;.
  After this change the value moves to the &#x60;id&#x60; field and is validated.
  This is the one change to existing parse output, and only for models that already write &#x60;@id&#x60;.
- A malformed &#x60;@id&#x60; value, or &#x60;@id&#x60; on an emission, parsed silently before and becomes a parse error.
  No file in &#x60;examples/&#x60; or &#x60;docs/&#x60; writes &#x60;@id&#x60; today.
- Existing &#x60;id:&#x60; attributes on actors, services or contexts keep their meaning.
- Annotations after an actor or service, before a context&#x27;s &#x60;{&#x60;, after a bare event declaration name, and after a read-model automation&#x27;s &#x60;from [...]&#x60; were parse errors, so no valid model changes meaning.

## Acceptance criteria

- [ ] Every element in the table accepts &#x60;@id(x)&#x60; and exposes &#x60;id&#x60; on the parsed model; the example above parses.
- [ ] An element without &#x60;@id&#x60; has no &#x60;id&#x60; key, and &#x60;parse -f json&#x60; output for every file in &#x60;examples/&#x60; is unchanged.
- [ ] &#x60;@id&#x60; is removed from &#x60;annotations&#x60; wherever it is read.
- [ ] Actors, services and contexts keep &#x60;@note(...)&#x60; and other annotations, and &#x60;id:&#x60; attributes stay attributes.
- [ ] Malformed ids, &#x60;@id&#x60; written twice on one block, and &#x60;@id&#x60; on an emission or fact are parse errors with the messages above.
- [ ] &#x60;duplicate-id&#x60; fires across kinds; &#x60;id-conflict&#x60; fires for one command or boundary written with two ids; neither fires for blocks of one command repeating the same id.
- [ ] &#x60;id-coverage&#x60; fires only under &#x60;eventmodeling&#x60; and &#x60;slicerm&#x60; and stays silent in a model with no ids.
- [ ] The language reference documents &#x60;@id&#x60;, the id form, what counts as one element, and that ids are not box ids.
- [ ] &#x60;site/eventline.js&#x60; stays within the 60,000-byte gzip budget.
- [ ] &#x60;npm test&#x60; passes and the bench tables before and after are in the PR.

## Out of scope

- Ids as references: scenarios, &#x60;in Boundary(...)&#x60;, &#x60;on [...]&#x60;, &#x60;from [...]&#x60; and policy rules still refer to elements by name.
- Generated ids: parsing never invents an id.
  A separate command that writes missing ids into a file can be a follow-up.
- Ids on the system block, on scenarios, on emissions and on facts.
- Keying diagram boxes by id.

## Dependencies

None.
#155 gives workers a place for &#x60;@id&#x60;; if this ships first, workers keep name identity until #155 lands.
#156 later moves the id form into the kernel package without changing this behaviour.

## Notes from the code

- The proposal&#x27;s table says policies and event declarations already take &#x60;@id&#x60;.
  Probing 1.21.0 shows two gaps it misses: &#x60;from [ReadModel] @id(x) -&gt; ...&#x60; and &#x60;event name @id(x)&#x60; are both parse errors.
- The proposal gives &#x60;null&#x60; for an element without an id; the field is absent instead, so existing parse output does not change.
- The proposal&#x27;s example declares &#x60;actor Customer&#x60; and calls &#x60;customer -&gt; payInvoice(...)&#x60;.
  That is valid eventline, because actors match without regard to case; the example above uses one spelling only for clarity.
- Event declarations are folded into &#x60;events&#x60; and never reach JSON output, so the proposal&#x27;s &quot;declaration.annotations.id&quot; has no place in today&#x27;s output.
- Feature directory: specs/043-stable-ids
- Convergence rounds: 0
