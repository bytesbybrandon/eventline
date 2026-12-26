# frontline build contract

Status: locked 2026-12-25, after the owner accepted every recommendation ("accept recs").
Section 3 and decisions 8 and 9 are superseded by the productline brief (specs/069-productline/brief.md): frontline's engine becomes the Screens aspect of the productline app and has no app of its own.
Drafted 2026-12-24.
Source of truth: `specs/068-frontline/brief.md` on `chore/dev-all-products`.
Language: `products/eventline/docs/LANGUAGE.md` on `main`.
All CLI output below comes from `eventline-axi` 1.29.0, run on the files in this folder.

## 0. How to read this

Points the owner marked (decided) in the brief are copied in section 5 and are fixed.
The answers in section 8 were decided by the owner on 2026-12-25 and are fixed too.
Each place this contract refines the brief is tagged **Refines the brief**, and every such refinement was accepted on 2026-12-25.
One item is still open: which design tool's export comes first (section 8, decision 4).
Changing anything fixed here goes to the owner (section 5).
The worked examples in section 1 are the real acceptance target: if frontline draws something different from them, either frontline is wrong or this contract changes first.
`wireframes.html` in this folder draws every screen in section 1, with the model line each element comes from.

## 1. Worked examples

Files in this folder:

- `twitter-pure.dsl`: `products/eventline/site/examples/twitter-pure.dsl` from `main`, unchanged.
- `billing.dsl`: `products/eventline/site/examples/billing.dsl` from `main`, unchanged.
- `twitter-ui.dsl`: twitter-pure with only annotation lines added, each marked `// frontline variant`.
- `billing-front.dsl`: billing with one added line 21, `@front.message(...)`, marked the same way.
- `*.parse.json`: `eventline-axi parse -f json` output that every element below is read from.

These are the brief's "First step": `billing.dsl` plus one UI-heavy model.
twitter-pure fits as that second model: it has five commands a person starts and three read models, against billing's two and two.
It does not fit as it is, because it names no screen, so the marked `twitter-ui.dsl` variant supplies the screens, and no new model is written.
twitter has no `reject CODE` and billing has no list, so each covers what the other lacks.

Every citation is `file:line`.
Original facts cite the original file, and added facts cite the variant, because the variant's line numbers shift.

### 1.1 Rules frontline applies to both models

These follow from the brief's mapping table and from eventline's rule that a diagram draws only what the model states.

1. A screen exists only where a `@trigger(type=ui, name=...)` names it.
2. A command with a ui trigger becomes a button named after the command, on that screen, in the part the trigger names.
3. Its parameters become inputs, labelled with the parameter name and its type, or "type not stated".
4. A parameter marked `?` is an optional input.
5. A read model with a ui trigger becomes a block on that screen showing every field of its shape, by name.
6. `@query(returns=one)` draws a record, `list` draws rows, and `page` draws rows with next and previous page controls.
7. A read model with no `@query` is drawn as a plain field list and flagged "one, list or page not stated".
8. Each `reject CODE` branch draws an error state on every screen that offers that command, showing the code, the guard text as the reason, and the written message or a "no message" flag.
9. `@update(async)` draws a "not caught up yet" state on the read model block.
10. Who sees a screen is the union of the actors of its commands, without the declared services and workers, which are not people; eventline matches actors without regard to case, so `user` is the declared `User` (LANGUAGE.md line 1246).
11. Movement between screens comes only from a `flow`, whose steps the prototype walks in order, from `@front.opens` on a list, and from the navigation among one person's screens.
    It named the flow alone until [spec 080](../080-frontline-flow-design/spec.md) (FR-030), because the mock opens a tool from its card and the owner decided on 2026-12-25 to build everything the mock shows.
    frontline never infers a link from key names that match.
12. Commands run by a worker or policy, commands whose actor is a declared `service` or `worker`, and triggers of type endpoint, cli or agent, get no screen.
    A name declared both as an actor and as a service or worker is an actor, and a command with a ui trigger still gets the screen that trigger names.
13. Anything the model leaves unsaid is drawn in the marked gap style and listed, never filled in.
    An element that several triggers put on one screen has each of its findings once for that screen.

**Refines the brief, decision 7:** two states are frontline conventions, not model facts, and are drawn with a "convention" tag:

- a loading state on every read model block, because every read takes time;
- a "not found" state on a `returns=one` block, because a key can match nothing.

The brief's table does not list either, nor the page controls in rule 6.

### 1.2 Suggested screens (decision 1)

**Refines the brief, decision 1:** the brief proposed "one per actor and context".
On twitter-pure that gives one screen holding all five commands and no read model, because the model has no contexts and one acting actor.
The rule frontline uses reads the read models instead, for elements with no ui trigger:

1. Every read model not marked `@projection` gets a suggested screen named `<ReadModel>Screen`.
2. A command started by an actor that is not a declared service or worker goes on the suggested screen of every read model whose key names are all among the command's parameters.
3. Its other parameters become inputs on that screen.
4. A command that matches no read model gets its own form screen, `<Command>Screen`.
5. Every suggestion shows the exact `@trigger` line that would make it real, for the user to copy into the model.

It matches by exact name only, so it never guesses that `targetUserId` means a profile's `userId`.

### 1.3 twitter-pure.dsl, as it is

`eventline-axi triggers twitter-pure.dsl` returns `triggers: 0 results`, so frontline draws no stated screen.
It offers five suggested screens:

| Suggested screen | Shows | Offers | From |
| :--- | :--- | :--- | :--- |
| UserTimelineScreen | UserTimeline: tweetId, userId, content, media, createdAt, likes, retweets | nothing | twitter-pure.dsl:14-22 |
| TweetDetailsScreen | TweetDetails: content, media, createdAt, likes, retweets | likeTweet, retweet, deleteTweet, each keyed by tweetId | :24-26, :46, :53, :60 |
| UserProfileScreen | UserProfile: name, handle, bio, followers, following | nothing | :28-30 |
| PostTweetScreen | form: content (type not stated), media (optional, type not stated) | postTweet | :32 |
| FollowUserScreen | form: targetUserId (type not stated) | followUser | :39 |

No screen for `sendLikeNotification` (notification-worker, :73) or the trending policy (trending-analyzer, :68).

Gaps frontline lists for twitter-pure:

1. No screen is named, so all five screens above are suggestions (whole model).
2. One, list or page is not stated for UserTimeline, TweetDetails or UserProfile (:14, :24, :28).
3. Whether any read model can lag is not stated, so no "not caught up yet" state is drawn (:14, :24, :28).
4. All five refusals are recorded events, not `reject CODE`: tweet-rejected, follow-rejected, like-rejected, retweet-rejected, delete-rejected (:34, :41, :48, :55, :62).
   No read model shows them and no command returns them, so the model never says the person sees them; frontline draws no error state and flags each one (decision 3).
   `validate` already reports each as `rejection-as-event`.
5. Admin and Visitor are declared but start nothing, so no screen is theirs (:7, :8).
6. Who reads each read model is not stated, since read models name no actor (:14, :24, :28).
7. `followUser(targetUserId)` matches no read model key, so it lands on its own form screen (:39).
8. Nothing says how a person moves between screens: the model has no `flow`.

### 1.4 twitter-ui.dsl, the same model after the author answers the gaps

This is the "after" picture: the author accepted the suggestions, renamed and merged them into three screens, and answered gaps 2 and 3.
It shows the success measure "adjust, not redraw": the elements are the same, only names and placement changed.
`eventline-axi triggers twitter-ui.dsl` lists nine triggers, and `validate` reports no new findings.

**HomeScreen** (actor user)

- Compose box: inputs content, media (optional), button `postTweet` (twitter-ui.dsl:42-43).
- Timeline: UserTimeline as a page of rows with tweetId, userId, content, media, createdAt, likes, retweets (:18-28).
- Each row has a `likeTweet` button, keyed by the row's tweetId (:58-59).
- States: loading (convention), empty page, a page with next and previous controls, "not caught up yet" from `@update(async)` (:27).

**TweetScreen** (actor user)

- Tweet: TweetDetails as one record with content, media, createdAt, likes, retweets (:30-34).
- Buttons `likeTweet`, `retweet`, `deleteTweet` (:60, :68, :76).
- States: loading (convention), not found (convention), the record.

**ProfileScreen** (actor user)

- Profile header: UserProfile as one record with name, handle, bio, followers, following (:36-40).
- Button `followUser` with input targetUserId (:50-51).
- States: loading (convention), not found (convention), the record.

`likeTweet` has two triggers; frontline reads the `triggers[]` array from `parse -f json`, which holds both, and draws the button on both screens.

How screens connect: `flow PostATweet { postTweet, TweetDetails }` (:91) makes the prototype go from HomeScreen's Compose box to TweetScreen.
`validate` finds no `flow-gap`, because postTweet records tweet-created, which TweetDetails folds (:47, :30).

Gaps frontline still lists:

1. The flow opens TweetScreen, but postTweet returns nothing (no `@returns`) and tweet-created carries no tweetId, so which tweet to open is not stated (:42-48).
2. The five `*-rejected` events, as in 1.3 item 4 (:45, :53, :62, :70, :78).
3. Moving from a timeline row to TweetScreen, or to the author's ProfileScreen, is not in any flow.
   A flow `{ UserTimeline, likeTweet }` would get `flow-gap: nothing connects UserTimeline to likeTweet`, because likeTweet does not read UserTimeline.
4. ProfileScreen is keyed by userId, while followUser takes targetUserId, so whether the button follows the shown profile is not stated (:36, :50).
5. Admin and Visitor still have no screen (:11, :12).
6. The empty-page text for the Timeline is not written (coverage check 4).
7. deleteTweet refuses with delete-rejected when `!isOwner`, but nothing says whether non-owners see the button at all (:78).

### 1.5 billing.dsl, as it is

`eventline-axi triggers billing.dsl` lists one trigger: `InvoicesPage, Open button, ui, POST /invoices, Customer, openInvoice()`.

**InvoicesPage** (actor Customer, billing.dsl:9), stated

- Open button: inputs accountId (id) and amount (number), button `openInvoice`, route POST /invoices (:19-20).
- Error state `AMOUNT_INVALID`, reason "the amount is not positive", no message written (:21).
- Success state: nothing, because the command has no `@returns` and no read model is on this screen (:22).

Suggested screens, by the rule in 1.2:

- **InvoiceStatusScreen**: InvoiceStatus as a field list with state (text) (:29).
  It offers `refundInvoice` for Admin, keyed by invoiceId, with input amount (number), drawn with a "planned" tag from `@planned` (:24).
  Its error state is `ALREADY_REFUNDED`, reason "the invoice was refunded before", no message written (:26).
- **OverdueInvoicesScreen**: OverdueInvoices as a field list with invoiceId (id), daysLate (number) (:31).

No screen for `sendReminder` (reminder-sender, timer policy, :33-35) or `sendInvoiceEmail` (mailer, :43-44).

Coverage report frontline must print for billing.dsl, in this order:

1. A command a person starts that no screen offers: `refundInvoice` (Admin, planned), billing.dsl:24.
2. A read model meant for people that no screen shows: cannot tell for InvoiceStatus (:29) and OverdueInvoices (:31), since neither has a trigger, `@query` or `@projection`; OverdueInvoices is also read by a timer policy (:34).
3. A refusal code with no message: `AMOUNT_INVALID` on InvoicesPage (:21).
   `ALREADY_REFUNDED` (:26) is reported under item 1, since no screen can cause it yet.
4. A list with no empty state: nothing to check, since no read model says `returns=list` or `page`.
5. A screen element that names something the model no longer has: none.

Other gaps: accountId is typed in by the person, since nothing on the screen supplies it (:19); Admin has no screen (:10); the model has no `flow`, so the prototype has no path.

### 1.6 billing-front.dsl, the refusal message written

Line 21 adds `@front.message(AMOUNT_INVALID="Enter an amount above zero")`.
`parse -f json` lists it under `namespaced` as `{"namespace":"front","name":"message","raw":"AMOUNT_INVALID=\"Enter an amount above zero\"","line":21}`.
`validate` adds one note, `unchecked-namespace: not checked: front (1 annotation)`, which goes away once the front extension is loaded.
With it, coverage item 3 disappears and the InvoicesPage error state shows the message.

## 2. What frontline builds on

frontline follows archline, the product already built on eventline, read from `products/archline/package.json`, `src/` and `bin/` on `main`.

### 2.1 What archline does

- The engine `products/archline` (MIT, private, `src/` and `bin/`) lists two dependencies, each pinned to an npm tarball: `eventline-axi` 1.29.0 and `@productline/kernel` 0.1.2.
- It reads models through the library, not the CLI: `const { parse } = require('eventline-axi/parser')` in `bin/archline.mjs`, and the browser app imports the same `eventline-axi/parser`.
- It passes `parse` in as a dependency, as `importEventlineDsl(text, { parse })`, so the engine never imports eventline itself.
- It owns one namespace, `arch`, defined with `kernel.defineExtension({ namespace, version, sidecar: { parse }, rules })` and run through `kernel.createRegistry`.
- Its facts live in `.arch` text, the sidecar form the kernel reads beside a model.

### 2.2 What frontline consumes, exactly

| From | What | Used for |
| :--- | :--- | :--- |
| `eventline-axi/parser` | `parse(text)` | The whole model: `commands[]` with `actor`, `paramDefs`, `branches[].reject`, `branches[].guard`, `triggers[]`, `namespaced`, `line`; `views[]` with `shape`, `query`, `annotations.update`, `triggers[]`, `line`; `actors[]`; `policies[]`; `flows[]` |
| `eventline-axi` (main entry) | `check(model, { extensions: [front] })` | eventline's own findings frontline shows beside its gaps, such as `rejection-as-event` and `flow-gap`, and the `front` checks |
| `@productline/kernel` | `defineExtension`, `createRegistry` | The `front` namespace: its sidecar parser, its checks and the coverage rules |
| the `eventline-axi` CLI | `triggers`, `validate`, `parse -f json` | Test oracles only: frontline's screen list must match `triggers`, and its findings must include `validate`'s |

frontline computes its trigger list from `triggers[]` in the parse result, which holds every `@trigger` of an element, as `likeTweet`'s two show.
It pins both dependencies to tarballs the way archline does, and moves them only in a pull request of their own.
The engine takes `parse` as a dependency, as archline's does, so the CLI and the browser app share one engine.
Checked for this contract: `parse` from the library returns the same fields as `parse -f json` for `twitter-ui.dsl` and `billing-front.dsl`, and that `check` returns the same 7 and 4 findings as `validate`.

### 2.3 What frontline owns

- The `front` namespace, defined with `kernel.defineExtension`, holding refusal messages, empty-state text and layout choices (decision 2).
- Those facts live in a sidecar beside the model, named after it, such as `billing.front` for `billing.dsl`, which the kernel already reads.
- Layout choices are keyed by element name, and one whose name disappears from the model is reported by coverage check 5 (decision 5).
- An inline `@front.message(...)`, as in `billing-front.dsl`, is read the same way, because the kernel joins inline annotations and the sidecar into one overlay; the sidecar is the documented home.
- Screens are never `front` facts: they stay eventline's own `@trigger` lines, so the `triggers` listing and the board keep seeing them.
- It never changes eventline; anything it needs from eventline goes to the owner as an eventline issue.

## 3. Site, app and docs (decided: frontline has all three)

### 3.1 How the existing products are laid out and served

- `pages.json` holds `site: /productline/`, `root: /productline/eventline/` and `archline: /productline/archline/`.
- `scripts/build-pages.js` copies `pages/` to the site root, `products/eventline/site/` to the eventline folder, `docs-site/dist` to `eventline/docs/` and `products/archline/app/dist` to the archline folder, and refuses two sources that write one file.
- `.github/workflows/pages.yml` builds `docs-site` and `products/archline/app`, runs `build-pages.js` and deploys; `ci.yml` stages the same tree for the disclosure and accessibility scans.
- eventline uses three folders: the landing page and playground in `products/eventline/site/`, the browser app in `site/app/` served at `eventline/app/`, and the Astro docs site in `docs-site/` served at `eventline/docs/`.
- archline uses one Vite app, `products/archline/app` (AGPL-3.0-only), whose routes are the landing page `/`, the app `/app` and the docs `/docs/...`, with a copy of `index.html` written per route because Pages has no fallback.
- `pages/index.html` lists each product, and the root `package.json` lists `products/archline/app` as a workspace.

### 3.2 Where frontline's three live

Decided on 2026-12-25 (decisions 8 and 9), following archline:

- Engine and CLI: `products/frontline/` (MIT), `src/` and `bin/frontline.mjs`.
- Site, app and docs: one Vite app in `products/frontline/app/` (AGPL-3.0-only), with routes `/` for the landing page, `/app` for the app and `/docs/...` for the docs.
  Note 2026-12-25: the owner changed this license to FSL-1.1-MIT (Functional Source License 1.1, MIT future license); the line above is history.
- Served at a new `pages.json` key, `frontline: /productline/frontline/`, so the three are at `/productline/frontline/`, `/productline/frontline/app` and `/productline/frontline/docs/`.

Wiring that has to change, each a line or two:

- `pages.json`: add the `frontline` key.
- `scripts/build-pages.js`: add `['products/frontline/app/dist', <frontline folder>]` and the same "not the same folder" check archline has.
- `pages.yml`: build `products/frontline/app` before `build-pages.js`.
- `ci.yml`: an app job like `archline-app`; the disclosure scan covers frontline without change, because it scans the `build-pages.js` tree.
- `pages/index.html`: one list item for frontline.
- Root `package.json`: add `products/frontline/app` to `workspaces`.

### 3.3 What each holds

- **Site (landing page):** what frontline does in one line, the before and after of `billing.dsl` (model text beside its wireframe and coverage report), one call to open the app, and links to the docs and the source.
- **App:** open or paste a model, see the wireframes, the coverage report and the suggested screens, load `tokens.json` and `DESIGN.md`, switch to full design, and walk a flow as a prototype; everything stays in the browser.
- **Docs:** getting started, what frontline reads from a model (the table in 1.1), the suggestion rule, every coverage check with its fix, the `front` namespace, and the tokens format.

### 3.4 Which belong to the first slice and which come later

- First slice: the engine and CLI only, on `billing.dsl` (section 7).
- Second slice: the app at `/app` showing the same billing output, the docs pages "Getting started" and "Coverage checks", and the Pages wiring in 3.2.
- Later: the rest of the docs, the remaining must features in the app, and the landing page, because its look is visual identity and goes to the owner.

## 4. Out of scope for this round

- Creating or editing a brand or visual identity.
- Freeform drawing, or moving elements onto screens the model does not name.
- React or any other production code.
- Real-time collaboration, hosted storage, sign-in and AI providers.
- Parsing `DESIGN.md`; it is shown as text only.
- Writing to the model file; frontline shows the lines to copy.
- Screens for endpoint, cli or agent triggers, workers, policies and services.
- Folder models; one `.dsl` file per run.
- Screen visibility rules, such as hiding a button from non-owners.
- Responsive or mobile variants, animation and translation of messages.
- Changes to the eventline language; anything frontline needs from it is filed as an eventline issue for the owner.

## 5. Who decides what

Fixed, decided by the owner in the brief:

- Target user: engineers who have an event model but no designer.
- Two levels over the same screens: wireframe, then full design as a clickable prototype.
- React code only after the prototype proves useful.
- Coverage is what sets frontline apart.
- frontline imports an identity and never creates one.
- It uses `@productline/kernel` and parses models with `eventline-axi`.
- MIT for the engine and CLI, AGPL-3.0-only for the browser app.
  Note 2026-12-25: the owner changed this license to FSL-1.1-MIT (Functional Source License 1.1, MIT future license); the line above is history.
- frontline has a site (landing page), an app and docs, like eventline and archline.
- frontline builds on top of eventline, like archline.

The team lead decides alone:

- Wireframe layout details, spacing, the gap style and the placeholder data.
- Names of internal modules, files, functions and CLI flags.
- Internal structure, tests and the order of work inside a feature.
- The exact syntax of `front` facts inside the sidecar, which decision 2 settles as the place they live.
- Fixes that make frontline match this contract.

Always goes to the owner:

- What frontline is for, and who it is for.
- Visual identity, including how the default theme and the landing page look.
- The landing page's words.
- Cutting or adding a feature, or changing the must cap of 5.
- The public address in `pages.json` and the line on the products page.
- Anything marked (decided), and any change to section 1's worked examples.
- Any change to the suggestion rule in 1.2, or to any other decision in section 8.
- Which design tool's export comes first (the open item in decision 4).
- Any change to eventline itself, licences, releases and every merge.

## 6. Acceptance demos

Each demo uses the files in this folder and passes only when the visible result matches exactly.

### 6.1 Wireframes

1. Open `twitter-ui.dsl`.
2. See HomeScreen, TweetScreen and ProfileScreen with the parts, field names, buttons and states in 1.4, each element showing its line.
3. Open `billing.dsl` and see InvoicesPage as in 1.5.
4. Click any element and see the model line it came from.

### 6.2 Coverage checks

1. Open `billing.dsl` and see the five-item report in 1.5, each item linking to its line.
2. Open `billing-front.dsl` and see item 3 gone and the message on the AMOUNT_INVALID state.
3. In `billing-front.dsl`, change `reject AMOUNT_INVALID` on line 22 to `reject AMOUNT_NOT_POSITIVE`.
4. See check 5 report that the message names `AMOUNT_INVALID`, which the model no longer has, and check 3 report `AMOUNT_NOT_POSITIVE` with no message.
5. Open `twitter-ui.dsl` and see check 4 report the Timeline page with no empty-state text.

### 6.3 Suggested screens

1. Open `twitter-pure.dsl`.
2. See the five suggested screens in 1.3, each marked "suggested" and each with its `@trigger` line to copy.
3. Copy the TweetDetailsScreen lines into the model and reopen it.
4. See TweetDetailsScreen drawn as a stated screen, and `eventline-axi triggers` list its four triggers.

### 6.4 Token import

1. Open `twitter-ui.dsl` in full design with no tokens and see the plain default theme.
2. Load a sample `tokens.json` in the W3C design tokens format, exported from the design tool the owner names (decision 4).
3. See the same three screens use its colour, type and spacing values, with nothing moved.
4. Load a `DESIGN.md` and see it as text beside the screens.
5. Remove the tokens and see the default theme return.

### 6.5 Clickable prototype

1. Open `twitter-ui.dsl`, pick flow PostATweet and start it.
2. On HomeScreen, type into content and click `postTweet`.
3. See TweetScreen open, the flow marked complete, and the gap "which tweet to open is not stated" shown.
4. Click `likeTweet` on a timeline row and see a note that it is in no flow, with no navigation.

### 6.6 Site

1. Open `/productline/frontline/` from the products page.
2. See the one-line description, `billing.dsl` beside its InvoicesPage wireframe and coverage report, and a button that opens the app.
3. Click it and land in the app with `billing.dsl` loaded.
4. The disclosure and accessibility scans in `ci.yml` pass on the page.

### 6.7 App

1. Open `/productline/frontline/app` and paste `billing.dsl`.
2. See InvoicesPage and the coverage report exactly as in 1.5, the same as the CLI prints.
3. Reload the page and see nothing sent over the network and nothing asked for sign-in.
4. Demos 6.1 to 6.5 then pass in the app as well as in the CLI, as each feature lands.

### 6.8 Docs

1. Open `/productline/frontline/docs/`.
2. From the coverage report in the app, follow the link on `AMOUNT_INVALID` and land on that check's docs page, which says how to fix it.
3. Copy the getting-started example into the app and see the screens the page says you will see.
4. The build fails on a broken link between pages, as eventline's docs build does.

## 7. First end-to-end slice

Model: `billing.dsl`, unchanged, because it is the only one with a real ui trigger and a real `reject CODE`.
Scope: model in, InvoicesPage wireframe out, the coverage report in 1.5, and the `billing-front.dsl` message demo.
It is a CLI that writes a static HTML wireframe and prints the coverage report (decision 6).
It calls `parse` from `eventline-axi/parser` and `check` from `eventline-axi`, as section 2.2 says, and needs no browser export yet (brief risk 3).
It does not need the open item in decision 4, because token import is not in this slice.
Live demo to the owner, before anything scales:

1. Run frontline on `billing.dsl` and open the wireframe.
2. Show InvoicesPage matching 1.5, with line links.
3. Show the five-item coverage report matching 1.5.
4. Switch to `billing-front.dsl` and show item 3 clear.
5. Do steps 3 and 4 of demo 6.2.

Nothing else starts until the owner has seen this slice.

## 8. Decisions

The owner accepted every recommendation on 2026-12-25 ("accept recs").
Each decision below is decided by the owner on 2026-12-25.

1. **Suggested screens rule.**
   The brief's "one per actor and context" gives twitter-pure one screen with five commands and no data.
   Decided: the read-model rule in 1.2.
2. **Where frontline's own facts live.**
   Decided: screens stay as eventline's own `@trigger` lines, and messages, empty-state text and layout choices go in a `.front` sidecar beside the model, such as `billing.front`, which the kernel already reads, so the model stays clean.
3. **`*-rejected` events are not refusals.**
   Decided: frontline flags them and points to `validate`'s `rejection-as-event`, since a recorded event is not a refusal.
4. **tokens.json format.**
   Decided: the W3C design tokens format, settled against one real export.
   Asked whether it may read more than colour, dimension and font family, the owner said on 2026-12-25: "yes. the sky is the limit on what they can do within what's feasible (if it is easy to do)."
   So it also reads font weights, numbers and a card's shadow, for the 29 names in [spec 080](../080-frontline-flow-design/spec.md), and a short form of each value that a person can write by hand.
   Still open: which design tool's export comes first.
   Until a test reads a real export from a tool, no text says that tool is supported.
5. **Keeping layout choices after a model change (brief success item 4) is in this round.**
   Decided: only as far as coverage check 5 needs: layout choices keyed by element name in the sidecar, reported when the name disappears.
6. **CLI first.**
   Decided: the first slice is a CLI that writes a static HTML wireframe, and the browser app follows it.
7. **Loading and not-found states.**
   Decided: both are drawn as marked conventions, as in 1.1.
8. **One app with three routes.**
   Decided: archline's layout, one Vite app in `products/frontline/app` with `/`, `/app` and `/docs/...`.
9. **The public address.**
   Decided: `/productline/frontline/`, under a new `frontline` key in `pages.json`.
