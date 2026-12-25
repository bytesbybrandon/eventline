# frontline mocks

Static mocks for the [frontline brief](../brief.md): a landing page, the app and one docs page.
Run `npm run dev` at the root and open the frontline address it prints.
The mocks are not part of the published site.

## What is real and what is not

- The coverage list, the states and the line numbers are worked out from `models.js` and the text of each `.dsl` file.
- `models.js` was written by hand from the models; nothing is parsed with `eventline-axi`.
- Both levels are drawn from the same definition by `render.js`, and the full design takes its values from a `tokens.json`.
- The rows on the screens are invented, and changes made in the app are lost on reload.
- `models/tool-library.dsl` was written for the mock; eventline's parser reads it, and its default checks report only info notes.

## The landing page

Red film covers whatever is not settled yet, and the visitor takes it off.

- The headline is on a solid sheet of film that hides a real generated screen, except at one loose corner, and scrolling peels the sheet back.
- One scrap stays where `LOAN_LIMIT` has no message, and it comes off when the visitor writes one.
- The other four gaps are pieces of film too, each with its fix and the finished part of the screen under it.
- Scrolling pulls those four off one by one, and pressing one pulls it off at once; with reduced motion they only come off by pressing.
- A visitor who scrolls past the question without answering gets the example message, so no gap waits at the bottom.
- The last line of the page is covered by one strip for each gap that is still open.
- The answers are kept in `sessionStorage` for the tab, and the app opens the tool library with them filled in.
- On a small screen, or with reduced motion, the first sheet comes off as soon as the visitor scrolls, and the page never holds the scroll.
- `peel.js` works out the fold and sets it as custom properties, and `landing.css` draws it.

## Screen sizes in the app

- Every screen is laid out at a device's size and scaled down to fit, never up: desktop 1280 × 800, tablet 820 × 1180 and phone 390 × 844.
- A screen longer than its device scrolls inside it, and choosing a state scrolls to what changed.
- The size applies to the thumbnails and to a playing flow too, and is kept in the address as `size`.
- Full screen shows one screen with no frame at the display's own size, and Esc leaves it.

## Screens

| Model | Screen | Who | In the model |
|---|---|---|---|
| billing | `InvoicesPage` | Customer | Named |
| billing | `BillingAdminPage` | Admin | Suggested |
| tool-library | `CataloguePage`, `ToolPage`, `MyLoansPage` | Member | Named |
| tool-library | `FrontDeskPage`, `RepairsPage` | Librarian | Named |

## What the mapping leaves open

Writing the screens out by hand raised these questions.

1. **A read model does not say who reads it.**
   `actor` is on commands only, so a screen that only shows data, such as `CataloguePage`, has no stated audience.
2. **Not every parameter is an input.**
   `accountId` in `openInvoice` should come from the session, and `toolId` in a list comes from the row.
   The mock assumes this, but the model does not say it.
3. **Some ids have no source.**
   `refundInvoice(invoiceId)` needs a way to find the invoice, and the only read model that lists invoices lists overdue ones.
4. **A list is only known from `@query(returns=list)`.**
   `OverdueInvoices` has no `@query`, so the mock guesses, and adds the annotation when you accept the screen.
5. **`billing.dsl` has no `flow`.**
   There is no order to play its screens in, so the Play button is off for that model.
6. **Fields have no units or names for people.**
   `deposit: number` shows as `40` with no currency, and labels are made from the field name.
7. **A model holds no example data.**
   The full design needs some; the steps in a `scenario` could supply it.
