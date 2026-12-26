# productline

productline is one app for an event model and the aspects built on it: the Model (eventline), Architecture (archline) and, later, Screens (frontline).
This folder holds the project store, and `app/` holds the app, published at `/productline/app/`.

## The project store

The store saves a project the way eventline's app saves a model, at `eventline.app.v1.model.<id>`, with one added field, `project`, for everything else.
A project with only the Model has no `project` field, so every model saved in eventline is already a project and eventline's app keeps working on the same records.
[Spec 069](../../specs/069-productline/spec.md) gives the record field by field, in its "Lane C1: the store contract" section.

It covers:

- Turning Architecture on and off, keeping its text, positions and timeline while it is hidden.
- Keeping `drawn`, the last model text that could be drawn, while the current text is half typed.
- Merging two tabs part by part: a conflict only when both changed the same text, and each box's last move winning.
- Undo for the whole project, with a burst of typing as one step and one timeline entry.
- Share links (`#play=`, `#share=`, `#project=`, and archline's `#m=`), the project file, and the `.dsl` and `.arch` files the command-line tools read.
- Bringing in the document archline's app saved, which is left as it was.

Architecture opens through archline's exported functions only.
The `.arch` text first goes through `parseArch(text, archReferences(draft))`, because `decodeDocument` alone accepts some text that check rejects.
A project opens whatever state its parts are in: a problem in Architecture never keeps the Model from opening.

## The app

`app/` is archline's React app, built three times from one source.
`npm run build` there writes archline's app to `dist/`, productline's to `dist-productline/` and frontline's to `dist-frontline/`.
productline's build opens a project from this store and shows its Model: the text beside its drawing.
A model with several contexts and more than 60 names opens on a card for each context, and is then drawn one context at a time.
Under the text, eventline's checks say what they find and how to fix it, and each finding leads to its lines and its box.
Once Architecture is added, a switch shows either the Model or archline's workspace, and the address keeps the side as `&side=model` or `&side=architecture`.
The diagram follows the text 140 ms after the last key, and a half-typed line keeps the last good diagram with a note that it is behind.
A build check fails a build when it holds another's modules, and productline never writes the keys archline's app saves.
[Spec 071](../../specs/071-productline-app-shell/spec.md) and [spec 078](../../specs/078-productline-model-diagrams/spec.md) give the details.

## Using the store

The store is a plain ES module with no file system or network access, so the app can bundle it for the browser.
It takes everything it touches as arguments: the storage, a clock, a scheduler for the 2-second burst timer, an id source and eventline's parser.

```js
import { createProjectStore, createHistory, writeBurst, turnOn } from 'productline-project';
import { parse } from 'eventline-axi/parser';

const deps = { parse, now: Date.now, uuid: () => crypto.randomUUID(), schedule: (fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); } };
const store = createProjectStore(localStorage, deps);
const history = createHistory({ schedule: deps.schedule, onEnd: writeBurst(store, deps) });

const model = store.create({ text: 'system Shop {}' }).record;
const project = store.write(model, turnOn(model)).record;
```

Every write returns `{ ok: true, record }` or `{ ok: false, reason }`, where the reason is `storage`, `deleted`, `conflict`, `practice`, `newer` or `damaged`.

## Tests

From the repository root, after `npm install`:

```bash
npm test --workspace products/productline
node --test --test-reporter=spec products/productline/test/paper.test.js
```

The second command runs the spec's paper test, one step per row.
`test/contract.test.js` runs eventline's own store, unchanged, on the same storage as this one.
In this folder, `npm run measure` holds every function to CC 12 and the P1 CRAP limit, with no allow list.
In `app/`, `npm run e2e:productline` runs productline's browser tests and `npm run e2e` runs archline's.

## License

FSL-1.1-MIT, like the app; see [LICENSE](./LICENSE) and [the app's LICENSE](./app/LICENSE).
FSL-1.1-MIT lets anyone read, use and change the code for any purpose except a competing commercial product or service, and each version also becomes MIT two years after it is made available.
