# Scorecard: frontline mocks

Use this to compare two mocks made from the same [brief](brief.md).
It scores the ideas a mock shows, not the quality of its code.

| | Mock | Where |
|---|---|---|
| A | Dyad mock | [`mocks/`](mocks/README.md) |
| B | | |

## How to score

1. Do the five tasks below on mock A, then on mock B, at the same window size.
2. Write down what you saw before you give any points.
3. Check the gates, then score each row from 0 to 5.
4. If someone else can score too, compare notes only after both of you finish.

Score what is on the page, not what a README says it would do.
If a mock leaves something out, score that row 0 and write "missing" in the notes.

## Tasks

| # | Do this | Write down |
|---|---|---|
| 1 | Read the top of the landing page for ten seconds, then look away | What frontline does and who it is for, in your own words |
| 2 | Open `billing.dsl` and find everything its screens leave out | Which gaps in the answer key you found, and any extra ones |
| 3 | Clear one gap | How many steps it took, and whether you knew what changed |
| 4 | Move one screen from wireframe to full design | Whether it is still clearly the same screen |
| 5 | Play one flow from start to finish | Where you got stuck, if anywhere |

`billing.dsl` has no `flow`, so use each mock's other model for task 5.

### Answer key for `billing.dsl`

| Line | In the model | What a mock should show |
|---|---|---|
| 19 | `openInvoice` | On `InvoicesPage`, the only screen the model names |
| 21 | `AMOUNT_INVALID` | Gap: the refusal has no message |
| 24 | `refundInvoice` | Gap: no screen offers it |
| 26 | `ALREADY_REFUNDED` | Gap: no message, though it may appear only once `refundInvoice` has a screen |
| 29 | `InvoiceStatus` | Gap: no screen shows it |
| 31 | `OverdueInvoices` | Gap: no screen shows it, unless it is marked as not for people |

`sendReminder` and `sendInvoiceEmail` are started by workers, so neither should get a screen or a gap.

## Gates

Each gate comes from the brief.
A mock that fails one can still lend ideas, but it cannot win until that is fixed.

| Gate | A | B |
|---|---|---|
| Shows both a wireframe and a full design of the same screens | | |
| Shows which parts of the model no screen covers | | |
| Imports a visual identity and never offers to create one | | |
| Adds no field, action or refusal that the model lacks, unless it is marked as a suggestion or a gap | | |
| Needs no sign-in, hosted storage or AI provider | | |

## Scores

Points are the score times the weight, so the most a mock can get is 100.

| # | What to judge | Weight | 0 | 3 | 5 | A | B |
|---|---|---:|---|---|---|---:|---:|
| 1 | **Coverage:** gaps are easy to find and trace | 4 | No gaps shown | Gaps listed, but hard to trace to a line | Every gap in the key found, each with its line | | |
| 2 | **Screens:** they follow from the model | 3 | Generic screens | Real field names, but some states missing | Inputs, lists, refusals and empty states all match the model | | |
| 3 | **Fixing:** a gap can be cleared where you see it | 2 | No way to act | Says what to do | Clears in one step and shows what was written | | |
| 4 | **Suggestions:** a model that names few screens still gets some | 2 | Blank page | Suggests, but looks the same as a named screen | Clearly a suggestion, and easy to accept | | |
| 5 | **Two levels:** wireframe and full design | 2 | Two unrelated drawings | Same content, but you have to look for it | Plainly one screen, and the identity visibly changes it | | |
| 6 | **Prototype:** a flow can be played | 2 | Still pictures | Plays, but you lose your place | You always know who you are and what to press | | |
| 7 | **Landing page:** says what it does and for whom | 2 | Could be any design tool | Clear after scrolling | Right in task 1, and shown with a real example | | |
| 8 | **Docs:** an engineer could act on them | 1 | None | Explains the idea | Shows the model line, the gap and the fix | | |
| 9 | **Look:** has its own character and sits well beside eventline and archline | 1 | Looks like a template | Tidy but forgettable | Distinct, and the style helps you read it | | |
| 10 | **Access:** keyboard, phone width and contrast | 1 | Unusable without a mouse | Works with rough spots | All five tasks work by keyboard, and the landing page reads well on a phone | | |
| | **Total out of 100** | **20** | | | | | |

Use 1, 2 and 4 for anything in between.

## Notes

| # | A | B |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
| 6 | | |
| 7 | | |
| 8 | | |
| 9 | | |
| 10 | | |

## Decide

- **One mock leads by 10 points or more and passes every gate:** build on that one.
- **The gap is under 10 points:** pick the one with more points on rows 1 and 2, because coverage is what sets frontline apart.
- **Neither scores 3 or more on row 1:** choose neither, and rework the coverage view first.

Then take the best of the other mock: list each row it won by 2 or more, and name the one thing to copy.

| Decision | |
|---|---|
| Build on | |
| Copy from the other | |
| Leave out of both | |
| Scored by, and date | |
