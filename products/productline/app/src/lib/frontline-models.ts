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

/** The tokens file of each kept model, as its text under a key of its own, so eventline's record does not change (spec 083). */
export function tokenBox(box: Box) {
  const own = (id: string) => `${OURS}tokens.${id}`;
  return {
    get(id: string): string | null { try { return box.getItem(own(id)); } catch { return null; } },
    /** False when the browser can't keep it; null takes the file away. */
    set(id: string, text: string | null): boolean {
      try {
        if (text === null) box.removeItem(own(id));
        else box.setItem(own(id), text);
        return true;
      } catch { return false; }
    },
  };
}

/** The name of a downloaded file: what a file system refuses becomes a dash. */
// eslint-disable-next-line no-control-regex
export const fileName = (name: string, kind = "dsl") => `${name.replace(/[\\/:*?"<>|\x00-\x1f]+/g, "-").replace(/^[.\s]+|[.\s]+$/g, "") || "model"}.${kind}`;

export const NEW = "new";
const FIRST = "tool-library";
const COPY = / copy$/;
// Measured in Chromium: at 385 kB a key takes 0.3 s and at 988 kB 2 to 4 s, so the limit is under eventline's own 1 MB (spec 082 FR-004).
export const MOST = 400_000;
const TOO_LARGE = "it is larger than 400 kB";
export const isTokens = (f: { name: string }) => /\.json$/i.test(f.name);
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
  /** The text of the model's tokens file, and whether this browser keeps it. */
  tokens: string | null;
  tokensKept: boolean;
  /** The model's tokens were removed and can come back. */
  tokensGone: boolean;
  /** A tokens file that was refused, and each thing wrong with it. */
  wrong: { file: string; problems: string[] } | null;
}

export interface Kit {
  store: Store;
  createSession: (o: { store: Store; modelName: (text: string) => string; schedule: (fn: () => void, ms: number) => () => void; onChange: () => void }) => Session;
  modelName: (text: string) => string;
  acceptImport: (name: string, bytes: Uint8Array) => { ok: true; name: string; text: string } | { ok: false; reason: keyof typeof WHY };
  schedule: (fn: () => void, ms: number) => () => void;
  examples: Record<string, string>;
  starter: string;
  tokens: ReturnType<typeof tokenBox>;
  /** The tokens files that come with the examples. */
  exampleTokens: Record<string, string>;
  readTokens: (text: string) => { ok: boolean; problems: { message: string }[] };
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
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its inner functions at most 12; target <= 12
 * - Branch Coverage: from test/frontline-models.test.js, 97% of the file; target >= 80%
 * - CRAP Score: 12.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function createModels(kit: Kit) {
  const { store, examples } = kit;
  let key = 0;
  let said = "";
  let gone: { name: string; at: string | null; restore: () => Saved } | null = null;
  // The open model's tokens, and the id they are stored under: not the open model's until they are safely there.
  let tokens: string | null = null;
  let under: string | null = null;
  let removed: string | null = null;
  let wrong: View["wrong"] = null;
  let opening = false;
  const session = kit.createSession({ store, modelName: kit.modelName, schedule: kit.schedule, onChange: () => changed() });

  const isExample = (at: string) => Object.keys(examples).includes(at);
  // A copy nobody named says by its name which example it came from, also after a reload.
  const from = (name: string) => (COPY.test(name) && isExample(name.replace(COPY, "")) ? name.replace(COPY, "") : null);

  function view(): View {
    const { id, name, text, status } = session.state;
    const example = id === null && status === "draft" ? from(name) : null;
    return { at: id ?? example ?? (from(name) || NEW), name: example ?? name, text, example: example !== null, status, key, gone: gone?.name ?? null, said, tokens, tokensKept: status === "draft" || tokens === null || (id !== null && under === id), tokensGone: removed !== null, wrong };
  }
  let now = view();
  function changed() {
    // A copy, a save as new or a late first save gives the model an id, and its tokens go with it.
    const { id, status } = session.state;
    if (!opening && id !== null && under !== id && status !== "deleted" && kit.tokens.set(id, tokens)) under = id;
    now = view();
    kit.onChange(now);
  }

  /** Runs what opens another model, and takes that model's tokens. */
  function opens<T>(run: () => T): T {
    session.flush();
    opening = true;
    const done = run();
    opening = false;
    under = session.state.id;
    tokens = under === null ? kit.exampleTokens[view().at] ?? null : kit.tokens.get(under);
    removed = wrong = null;
    return done;
  }

  const showExample = (name: string) => session.openDraft(examples[name], `${name} copy`);

  /** Opens what an address names; false when this browser does not have it. */
  function show(at: string): boolean {
    if (at === NEW) opens(() => session.openDraft(kit.starter));
    else if (isExample(at)) {
      opens(() => showExample(at));
      const edited = at === FIRST ? kit.takeLanding() : null;
      if (edited !== null) type(edited);
    } else return opens(() => session.openModel(at));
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
    if (first) session.flush(); // the copy is there from the first change, so the address can name it
    else dropCopy();
    if (first) store.setMeta({ last: view().at });
    said = "";
    wrong = null;
    changed();
  }

  // The text and the tokens are the example's again and nobody named the copy, so there is nothing to keep (FR-007, spec 083 FR-011).
  function dropCopy() {
    const example = from(session.state.name);
    if (!example || session.state.text !== examples[example] || tokens !== (kit.exampleTokens[example] ?? null)) return;
    session.flush();
    const { id, status } = session.state;
    if (status === "conflict" || status === "deleted") return;
    if (id !== null) {
      store.remove(id);
      kit.tokens.set(id, null);
    }
    opens(() => showExample(example));
    store.setMeta({ last: example });
  }

  /** Gives the open model another tokens file, or none; an example becomes a copy, as for any change (spec 083 FR-010, FR-011). */
  function setTokens(text: string | null) {
    removed = text === null ? tokens : null;
    wrong = null;
    said = "";
    tokens = text;
    under = null;
    if (session.state.status === "draft") session.saveAsNew();
    changed();
    dropCopy();
    store.setMeta({ last: view().at });
    changed();
  }
  const undoTokens = () => { if (removed !== null) setTokens(removed); };

  /** A tokens file's text as it is on the disk, or what is wrong with it. */
  function readFile(f: { name: string; bytes: Uint8Array }): string | null {
    const no = (...problems: string[]) => { wrong = { file: f.name, problems }; return null; };
    if (f.bytes.length > MOST) return no("The file is larger than 400 kB.");
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(f.bytes); } catch { return no("The file is not text."); }
    const r = kit.readTokens(text);
    return r.ok ? text : no(...r.problems.map((p) => p.message));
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
    opens(() => session.openDraft("", name));
    session.edit(text);
    session.flush();
  }

  /**
   * Each file becomes a model and the first one opens; a tokens file then goes to the open model. The page says which were refused, and
   * why (FR-003, FR-004). True when tokens were taken.
   */
  function add(files: { name: string; bytes: Uint8Array }[]): boolean {
    const looks = files.filter(isTokens);
    wrong = null;
    addModels(files.filter((f) => !isTokens(f)));
    if (looks.length > 1) said = [said, "No tokens file was opened. A model has one, so there was no telling which. Drop one of them."].filter(Boolean).join(" ");
    const text = looks.length === 1 ? readFile(looks[0]) : null;
    if (text === null) { changed(); return false; }
    const says = said;
    setTokens(text);
    said = says;
    changed();
    return true;
  }

  function addModels(files: { name: string; bytes: Uint8Array }[]) {
    const read = files.map((f) => {
      if (!/\.(dsl|txt)$/i.test(f.name)) return { file: f.name, why: "it is not a .dsl, .txt or .json file" };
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
  }

  /** Deletes a kept model; restore brings it back until another one is deleted or the page closes (FR-010). */
  function remove(id: string) {
    const isOpen = session.state.id === id;
    if (isOpen) session.flush();
    const name = store.get(id)?.name;
    const had = isOpen ? tokens : kit.tokens.get(id);
    const r = store.remove(id);
    if (!r.ok || name === undefined) {
      said = "The model could not be deleted.";
      return changed();
    }
    kit.tokens.set(id, null);
    const restore = () => {
      const back = kit.tokens.set(id, had) ? r.restore() : ({ ok: false } as Saved);
      if (!back.ok) kit.tokens.set(id, null);
      return back;
    };
    gone = { name, at: isOpen ? id : null, restore };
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
    setTokens, undoTokens,
    closeWrong: () => { wrong = null; changed(); },
    /** Another tab wrote to storage. A model it deleted keeps its tokens here, for a save as new. */
    elsewhere: () => {
      session.storageChanged();
      const { id, status } = session.state;
      if (id === null || under !== id || status === "deleted") return;
      const theirs = kit.tokens.get(id);
      if (theirs === tokens) return;
      tokens = theirs;
      removed = null;
      changed();
    },
    keepMine: act(() => session.keepMine()),
    loadTheirs: act(() => session.loadTheirs()),
    saveAsNew: act(() => session.saveAsNew()),
  };
}
