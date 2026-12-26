import type { Box, Row, Saved, Session, State, Store } from "@/lib/frontline-store";

// frontline's saved models (spec 082): eventline's store and session, unchanged, under frontline's own keys. No React and no
// browser here: use-models.ts passes them in, so node --test runs all of it.

const THEIRS = "eventline.app.v1.";
const OURS = "frontline.app.v1.";

/** Browser storage as the store sees it: its keys become frontline's, and no other product's key is there (FR-011). */
export function ownStorage(box: Box): Box {
  const own = (key: string) => OURS + key.slice(THEIRS.length);
  return {
    getItem: (key) => box.getItem(own(key)),
    setItem: (key, value) => box.setItem(own(key), value),
    removeItem: (key) => box.removeItem(own(key)),
    key: (i) => theirKey(box.key(i)),
    get length() { return box.length; },
  };
}

/** A key in the browser as the store names it, or null when it is not frontline's. */
export const theirKey = (key: string | null) => (key?.startsWith(OURS) ? THEIRS + key.slice(OURS.length) : null);

/** The name of a downloaded file: what a file system refuses becomes a dash. */
// eslint-disable-next-line no-control-regex
export const fileName = (name: string) => `${name.replace(/[\\/:*?"<>|\x00-\x1f]+/g, "-").replace(/^[.\s]+|[.\s]+$/g, "") || "model"}.dsl`;

export const NEW = "new";
const FIRST = "tool-library";
const COPY = / copy$/;
// Measured in Chromium: at 385 kB a key takes 0.3 s and at 988 kB 2 to 4 s, so the limit is under eventline's own 1 MB (spec 082 FR-004).
export const MOST = 400_000;
const TOO_LARGE = "it is larger than 400 kB";
const WHY = { empty: "it is empty", "too-large": TOO_LARGE, binary: "it is not text" };

export interface View {
  /** What the address names: an example, "new" for a starter nobody changed, or a kept model's id. */
  at: string;
  name: string;
  text: string;
  /** An example as it ships: its name can't change, and its first change makes a copy. */
  example: boolean;
  status: State["status"];
  /** Changes when another model opens, and not when an example becomes a copy, so the editor keeps its caret and undo. */
  key: number;
  /** The name of the model deleted last, while it can come back. */
  gone: string | null;
  /** What happened, when the page should say so. */
  said: string;
}

export interface Kit {
  store: Store;
  createSession: (o: { store: Store; modelName: (text: string) => string; schedule: (fn: () => void, ms: number) => () => void; onChange: () => void }) => Session;
  modelName: (text: string) => string;
  acceptImport: (name: string, bytes: Uint8Array) => { ok: true; name: string; text: string } | { ok: false; reason: keyof typeof WHY };
  schedule: (fn: () => void, ms: number) => () => void;
  examples: Record<string, string>;
  starter: string;
  /** The tool library as the landing page left it, once. */
  takeLanding: () => string | null;
  onChange: (v: View) => void;
}

export type Models = ReturnType<typeof createModels>;

/**
 * The open model and everything that changes which one is open. Work is kept from its first change, and opening something else never
 * replaces it (spec 082).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (type runs on every key)
 * - Complexity: O(n) per key where n = the text's length, to compare it with the example; a save writes it once, half a second after the last key
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its inner functions at most 9; target <= 12
 * - Branch Coverage: from test/frontline-models.test.js, 96% of the file; target >= 80%
 * - CRAP Score: 9.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function createModels(kit: Kit) {
  const { store, examples } = kit;
  let key = 0;
  let said = "";
  let gone: { name: string; at: string | null; restore: () => Saved } | null = null;
  const session = kit.createSession({ store, modelName: kit.modelName, schedule: kit.schedule, onChange: () => changed() });

  const isExample = (at: string) => Object.keys(examples).includes(at);
  // A copy nobody named says by its name which example it came from, also after a reload.
  const from = (name: string) => (COPY.test(name) && isExample(name.replace(COPY, "")) ? name.replace(COPY, "") : null);

  function view(): View {
    const { id, name, text, status } = session.state;
    const example = id === null && status === "draft" ? from(name) : null;
    return { at: id ?? example ?? (from(name) || NEW), name: example ?? name, text, example: example !== null, status, key, gone: gone?.name ?? null, said };
  }
  let now = view();
  function changed() {
    now = view();
    kit.onChange(now);
  }

  const showExample = (name: string) => session.openDraft(examples[name], `${name} copy`);

  /** Opens what an address names; false when this browser does not have it. */
  function show(at: string): boolean {
    if (at === NEW) session.openDraft(kit.starter);
    else if (isExample(at)) {
      showExample(at);
      const edited = at === FIRST ? kit.takeLanding() : null;
      if (edited !== null) type(edited);
    } else if (!session.openModel(at)) return false;
    return true;
  }

  function open(at: string, says = "") {
    const had = show(at);
    if (!had) show(FIRST);
    key++;
    said = had ? says : "This browser does not have that model. A model is kept only in the browser that made it, so here is an example.";
    store.setMeta({ last: now.at });
    changed();
  }

  /** A pick from the menu; the model that is open stays as it is. */
  const pick = (at: string) => { if (at !== now.at || atRisk()) open(at); };
  /** The open text is not safely kept, so ask before leaving it (FR-012). */
  const atRisk = () => session.needsLeaveWarning();

  /** The model the address names, else the one that was open last, else the tool library (FR-008, FR-009). */
  function start(at: string | null) {
    const last = store.meta().last;
    open(at ?? (last && (last === NEW || isExample(last) || store.get(last)) ? last : FIRST));
  }

  function type(text: string) {
    const first = session.state.status === "draft";
    session.edit(text);
    const example = from(session.state.name);
    if (first) session.flush(); // the copy is there from the first change, so the address can name it
    else if (example && text === examples[example]) dropCopy(example);
    if (first) store.setMeta({ last: view().at });
    said = "";
    changed();
  }

  // The text is the example's again and nobody named the copy, so there is nothing to keep (FR-007).
  function dropCopy(example: string) {
    session.flush();
    const { id, status } = session.state;
    if (status === "conflict" || status === "deleted") return;
    if (id !== null) store.remove(id);
    showExample(example);
    store.setMeta({ last: example });
  }

  function rename(name: string) {
    const to = name.trim() || kit.modelName(session.state.text);
    if (now.example || to === session.state.name) return;
    session.flush();
    if (session.state.id !== null) {
      if (!store.update(session.state.id, { name: to }).ok) said = "This browser could not keep the new name.";
      session.storageChanged();
    } else {
      // A starter is kept from its first name too.
      session.openDraft(session.state.text, to);
      session.saveAsNew();
      store.setMeta({ last: view().at });
    }
    changed();
  }

  /** Opens a file's text as a model of its own, kept at once; when the browser can't keep it, it is still open and can be downloaded. */
  function openText(name: string, text: string) {
    session.openDraft("", name);
    session.edit(text);
    session.flush();
  }

  /** Each file becomes a model and the first one opens. The page says which were refused, and why (FR-003, FR-004). */
  function add(files: { name: string; bytes: Uint8Array }[]) {
    const read = files.map((f) => {
      if (!/\.(dsl|txt)$/i.test(f.name)) return { file: f.name, why: "it is not a .dsl or .txt file" };
      if (f.bytes.length > MOST) return { file: f.name, why: TOO_LARGE };
      const r = kit.acceptImport(f.name.replace(/\.txt$/i, ""), f.bytes);
      return r.ok ? r : { file: f.name, why: WHY[r.reason] };
    });
    const good = read.filter((r) => "text" in r);
    const bad = read.filter((r) => "why" in r).map((r) => `${r.file} was not opened, because ${r.why}.`);
    const [first, ...rest] = good;
    for (const f of rest) if (!store.create(f).ok) bad.push(`${f.name} was not opened, because this browser can't keep more models.`);
    if (first) {
      openText(first.name, first.text);
      key++;
      store.setMeta({ last: view().at });
    }
    said = [rest.length ? `${files.length - bad.length} models were added.` : "", ...bad].filter(Boolean).join(" ");
    changed();
  }

  /** Deletes a kept model; restore brings it back until another one is deleted or the page closes (FR-010). */
  function remove(id: string) {
    const isOpen = session.state.id === id;
    if (isOpen) session.flush();
    const name = store.get(id)?.name;
    const r = store.remove(id);
    if (!r.ok || name === undefined) {
      said = "The model could not be deleted.";
      return changed();
    }
    gone = { name, at: isOpen ? id : null, restore: r.restore };
    if (isOpen) open(store.list()[0]?.id ?? FIRST);
    else { said = ""; changed(); }
  }

  function restore() {
    if (!gone) return;
    const { at, name } = gone;
    if (!gone.restore().ok) {
      said = `This browser has no room to bring ${name} back.`;
      return changed();
    }
    gone = null;
    if (at) open(at);
    else changed();
  }

  const act = (run: () => void) => () => { said = ""; run(); store.setMeta({ last: view().at }); changed(); };
  return {
    get view() { return now; },
    list: (): Row[] => store.list(),
    start, pick, atRisk, type, rename, add, remove, restore,
    flush: () => session.flush(),
    /** Another tab wrote to storage. */
    elsewhere: () => session.storageChanged(),
    keepMine: act(() => session.keepMine()),
    loadTheirs: act(() => session.loadTheirs()),
    saveAsNew: act(() => session.saveAsNew()),
  };
}
