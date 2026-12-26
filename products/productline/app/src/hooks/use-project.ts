import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { encodeDocument, metrics, parse, project as projectView, type ArchDocument } from "@/lib/archline";
import { useEngine } from "@/hooks/use-engine";
import {
  createHistory,
  writeBurst,
  turnOn,
  hide,
  modelName,
  openArchitecture,
  translate,
  type Failure,
  type History,
  type Opened,
  type Part,
  type ProjectPart,
  type ProjectRecord,
  type Summary,
  type WriteResult,
} from "@/lib/project";
import { projectStore as store, storeDeps, schedule, MODEL_KEY, INDEX_KEY } from "@/lib/project-store";
import { createParseCache } from "@/lib/model/parse-cache";
import { statusOf, type Status } from "@/lib/model/status";
import { readAddress, writeAddress, type Side } from "@/lib/model/side";
import { STARTER } from "@/lib/model/starter";

// One parse per text for the status line, the diagram and its error (spec 074 FR-053, research R2); callers only read the model.
const cachedParse = createParseCache(parse);

// The diagram follows the text this long after the last key (spec 069 FR-012).
export const REDRAW_MS = 140;

/** A project not saved yet: the store creates it on its first key or change (research R7). */
export interface Draft {
  id?: undefined;
  name: string;
  text: string;
  project?: ProjectPart;
}

/** What the app must show about the last store result (data-model.md Notices). */
export type ProjectNotice =
  | { kind: "conflict"; parts: Part[]; mine: ProjectRecord }
  | { kind: "deleted"; held: ProjectRecord }
  | { kind: "storage" }
  | { kind: "practice" }
  | null;

interface Tab {
  record: ProjectRecord | Draft;
  base: ProjectRecord | null;
  lastGood: string | null;
  opened: Opened | null;
  /** The first error of the text while the diagram is behind it, with the parser's line (FR-031). */
  behind: string | null;
  shown: ArchDocument | null;
  history: History;
  notice: ProjectNotice;
  storageOk: boolean;
  readOnly: boolean;
  unreadable: "newer" | "damaged" | null;
  redoable: number;
  /** What the parser read in the text, after the pause (spec 074 FR-051). */
  status: Status;
  /** The last model that parsed in this project, for the completion names (spec 074 FR-030). */
  names: unknown;
  /** The text that model was read from (spec 078 FR-011). */
  namesText: string;
  /** The side the address asks for (spec 078 FR-035). */
  side: string | null;
  /** Counts the projects opened in this tab, so the editor starts afresh for each (spec 074 FR-030, FR-031). */
  serial: number;
}

/** The open project's saved state in words, the first that applies (spec 074 FR-017). */
export type SavedState =
  | "Not saved: changed in another tab"
  | "Not saved: deleted in another tab"
  | "Not saved: storage full or blocked"
  | "Draft"
  | "Saving"
  | "Saved";

/** A row of the projects menu (spec 074 FR-010, FR-012). */
export interface ProjectRow {
  id: string;
  name: string;
  updatedAt: number;
  open: boolean;
  /** A practice attempt: finished ones open read-only, running or paused ones belong to eventline's app. */
  practice: "finished" | "active" | null;
}

// The reason a menu action did not happen, for its message (spec 074 FR-014 to FR-016).
const REASONS: Record<string, string> = {
  storage: "browser storage is full or blocked",
  deleted: "it was deleted in another tab",
  conflict: "another tab changed it",
  practice: "it is a practice attempt",
  newer: "a newer productline saved it",
  damaged: "its saved data is damaged",
};
const FIRST = "the open project could not be saved first";
export const reasonOf = (r: Failure) => REASONS[r.reason] ?? r.reason;

/**
 * The saved state of a tab, in FR-017's order.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (once per render)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 9 measured with ESLint's complexity rule; target <= 10
 * - Branch Coverage: not measured by node --test; e2e projects-menu.spec.ts and store-results.spec.ts reach each state; target >= 70%
 * - CRAP Score: 9.0 at full coverage; threshold <= 15
 * - Caching: none
 */
function savedState(t: Tab): SavedState {
  if (t.notice?.kind === "conflict") return "Not saved: changed in another tab";
  if (t.notice?.kind === "deleted") return "Not saved: deleted in another tab";
  if (!t.storageOk) return "Not saved: storage full or blocked";
  if (!saved(t.record)) return "Draft";
  return t.record.text !== t.base?.text ? "Saving" : "Saved";
}

const saved = (r: ProjectRecord | Draft): r is ProjectRecord => typeof r.id === "string";

/** What another tab did to this tab's last save that only the person can settle: deleted it, or saved over it in the same instant. */
function takenFrom(mine: ProjectRecord): ProjectNotice {
  if (!store.get(mine.id)) return { kind: "deleted", held: mine };
  const parts = store.lost(mine);
  return parts.length ? { kind: "conflict", parts, mine } : null;
}
const architectureOn = (r: ProjectRecord | Draft) => r.project?.architecture?.on === true;
const emptyDraft = (): Draft => ({ name: modelName(""), text: "" });
// A browser with nothing saved starts from eventline's small model (spec 078 FR-018).
const firstDraft = (): Draft => (store.list().length ? emptyDraft() : { name: modelName(STARTER), text: STARTER });
const address = () => readAddress(window.location.hash);
const hashId = () => address().id;

/**
 * One tab's project: the record on screen, the base every write starts from, the diagram and the one undo list,
 * all through productline's store (spec 071 FR-020 to FR-044, data-model.md Tab state).
 * State lives in a ref, because the store's history calls back into it from timers; `sync` renders it.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every key and every Architecture change)
 * - Complexity: O(T) per redraw where T = model text length (the parse), once per 140 ms pause
 * - Cyclomatic Complexity (CC): each inner function on its own, at most 17 (the storage listener, which this spec leaves as it was), measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e-productline covers each path; target >= 80%
 * - CRAP Score: not measured; threshold <= 15
 * - Caching: the view and metrics of the shown document are memoised on it
 */
export type ProjectTab = ReturnType<typeof useProject>;

export function useProject() {
  const engine = useEngine();
  const [, render] = useReducer((n: number) => n + 1, 0);
  const tab = useRef<Tab | null>(null);
  const redrawTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serial = useRef(0);
  // The editor takes focus when it next appears (spec 074 FR-013, FR-016).
  const focus = useRef(false);
  const sync = render;

  const fail = useCallback((r: Failure, held: ProjectRecord | Draft) => {
    const t = tab.current!;
    if (r.reason === "conflict") t.notice = { kind: "conflict", parts: r.parts, mine: held as ProjectRecord };
    else if (r.reason === "deleted") t.notice = { kind: "deleted", held: held as ProjectRecord };
    else if (r.reason === "storage") {
      t.storageOk = false;
      t.notice = { kind: "storage" };
    } else if (r.reason === "practice") t.readOnly = true;
    else t.unreadable = r.reason;
  }, []);

  // Draws the record on screen now: the text when it draws, else the last good text (research R5).
  const redraw = useCallback(() => {
    const t = tab.current!;
    if (redrawTimer.current) clearTimeout(redrawTimer.current);
    redrawTimer.current = null;
    t.behind = null;
    t.status = statusOf(t.record.text, cachedParse);
    if (t.status.model) {
      t.names = t.status.model;
      t.namesText = t.record.text;
    }
    if (!architectureOn(t.record) || t.unreadable) {
      t.opened = null;
      return;
    }
    const r = t.record;
    const o = openArchitecture({ ...(r as ProjectRecord), project: { ...r.project!, drawn: t.lastGood ?? undefined } }, { parse: cachedParse });
    t.opened = o;
    if (o?.ok) {
      t.shown = o.doc;
      if (o.from === "text") t.lastGood = r.text;
    }
    // Parsed again only when the text did not draw, once per pause, never per render.
    if (o && o.from !== "text") {
      const now = translate(r.text, cachedParse);
      t.behind = now.ok ? null : now.message;
    }
  }, []);

  // A write that worked: its record is on screen and is the base, and the diagram reopens from it (research R7).
  const adopt = useCallback(
    (record: ProjectRecord) => {
      const t = tab.current!;
      t.record = record;
      t.base = record;
      t.storageOk = true;
      if (t.notice?.kind === "storage") t.notice = null;
      redraw();
    },
    [redraw],
  );

  const newHistory = useCallback(() => {
    const burst = writeBurst(store, storeDeps);
    return createHistory({
      schedule,
      onEnd: (step) => {
        const r: WriteResult = burst(step);
        if (r.ok) adopt(r.record);
        else fail(r, step.after);
        // A timer ends most bursts; an action that flushes renders after it anyway.
        queueMicrotask(sync);
        return r;
      },
    });
  }, [adopt, fail, sync]);

  const show = useCallback(
    (record: ProjectRecord | Draft, opts: { readOnly?: boolean; unreadable?: "newer" | "damaged" | null } = {}) => {
      const t = tab.current;
      if (t?.history) t.history.flush();
      const here = address();
      const side = here.id === record.id ? here.side : null;
      tab.current = {
        record,
        base: saved(record) ? record : null,
        lastGood: record.project?.drawn ?? record.text,
        opened: null,
        behind: null,
        shown: null,
        history: newHistory(),
        notice: t?.notice?.kind === "practice" ? t.notice : null,
        storageOk: t?.storageOk ?? true,
        readOnly: opts.readOnly ?? false,
        unreadable: opts.unreadable ?? null,
        redoable: 0,
        status: { kind: "empty", message: "" },
        names: null,
        namesText: "",
        side,
        serial: ++serial.current,
      };
      if (saved(record)) {
        store.setMeta({ last: record.id });
        window.history.replaceState(null, "", writeAddress(record.id, side));
      } else if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
      redraw();
    },
    [newHistory, redraw],
  );

  // FR-020: the project #project= names, else the last one opened here, else a new one.
  const open = useCallback(
    (id: string | null, fromHash: boolean) => {
      const r = id ? store.open(id) : null;
      if (r?.ok) {
        show(r.record, { readOnly: r.readOnly, unreadable: r.project && !r.project.ok ? r.project.reason : null });
        return true;
      }
      if (fromHash && id) {
        show(emptyDraft());
        tab.current!.notice = { kind: "practice" };
        return true;
      }
      return false;
    },
    [show],
  );

  if (!tab.current) {
    const last = store.meta().last;
    if (!open(hashId(), true) && !open(typeof last === "string" ? last : null, false)) show(firstDraft());
  }

  // Every action that ends a burst flushes it first and stops on a failed write (research R7).
  const flushFirst = useCallback(() => {
    const t = tab.current!;
    const held = t.record;
    const r = t.history.flush();
    if (r && !r.ok) {
      fail(r, held);
      return false;
    }
    return true;
  }, [fail]);

  // A new project is saved on its first change, before any burst starts (research R7).
  const ensureSaved = useCallback((): ProjectRecord | null => {
    const t = tab.current!;
    if (saved(t.record)) return t.record;
    const d = t.record;
    const r = store.create({ name: d.name, text: d.text, project: d.project });
    if (!r.ok) {
      fail(r, d);
      return null;
    }
    t.record = r.record;
    t.base = r.record;
    t.storageOk = true;
    store.setMeta({ last: r.record.id });
    window.history.replaceState(null, "", writeAddress(r.record.id, t.side));
    return r.record;
  }, [fail]);

  const type = useCallback(
    (text: string) => {
      const t = tab.current!;
      if (t.readOnly) return;
      performance.mark("pl:key");
      const before = t.record;
      const follows = before.name === modelName(before.text);
      const next = { ...before, text, name: follows ? modelName(text) : before.name };
      const record = ensureSaved();
      if (!record) {
        t.record = next;
      } else {
        const after = { ...record, text, name: next.name };
        t.history.edit(record, after);
        t.record = after;
        t.redoable = 0;
      }
      if (redrawTimer.current) clearTimeout(redrawTimer.current);
      redrawTimer.current = setTimeout(() => {
        redraw();
        sync();
      }, REDRAW_MS);
      sync();
    },
    [ensureSaved, redraw, sync],
  );

  // A step of its own: flush, write from the base, record the step only when the write worked.
  const change = useCallback(
    (make: (current: ProjectRecord) => ProjectRecord) => {
      const t = tab.current!;
      if (t.readOnly || !flushFirst()) return void sync();
      const current = ensureSaved();
      if (!current) return void sync();
      const after = make(tab.current!.record as ProjectRecord);
      const r = store.write(t.base ?? current, after);
      if (r.ok) {
        t.history.change(tab.current!.record as ProjectRecord, after);
        t.redoable = 0;
        adopt(r.record);
      } else fail(r, after);
      sync();
      return r;
    },
    [flushFirst, ensureSaved, adopt, fail, sync],
  );

  // Shows a side of the open project, one press of Back from the side before it (spec 078 FR-035, FR-036).
  const showSide = useCallback(
    (side: Side) => {
      flushFirst();
      const t = tab.current!;
      if (saved(t.record) && t.side !== side) {
        t.side = side;
        window.history.pushState(null, "", writeAddress(t.record.id, side));
      }
      sync();
    },
    [flushFirst, sync],
  );

  const addArchitecture = useCallback(() => {
    if (change((r) => turnOn(r))?.ok) showSide("architecture");
  }, [change, showSide]);
  const hideArchitecture = useCallback(() => change((r) => hide(r)), [change]);

  // An Architecture change from the workspace, mapped onto the project (research R6, data-model.md).
  const commit = useCallback(
    (next: ArchDocument) => {
      const from = tab.current!.shown;
      change((current) => {
        const { arch, positions, history } = JSON.parse(encodeDocument(next));
        const known = new Set((from?.history ?? []).map((e: { id: string }) => e.id));
        const a = current.project!.architecture!;
        const timeline = [...(a.timeline ?? []), ...history.filter((e: { id: string }) => !known.has(e.id))];
        return { ...current, project: { ...current.project!, architecture: { ...a, text: arch, positions, timeline } } };
      });
    },
    [change],
  );

  const step = useCallback(
    (which: "undo" | "redo") => {
      const t = tab.current!;
      if (t.readOnly || !flushFirst()) return sync();
      const pair = which === "undo" ? t.history.undo() : t.history.redo();
      if (!pair) return sync();
      t.redoable += which === "undo" ? 1 : -1;
      const r = store.apply(pair[0], pair[1]);
      if (r.ok) adopt(r.record);
      else fail(r, pair[1]);
      sync();
    },
    [flushFirst, adopt, fail, sync],
  );
  const undo = useCallback(() => step("undo"), [step]);
  const redo = useCallback(() => step("redo"), [step]);

  const flush = useCallback(() => {
    flushFirst();
    sync();
  }, [flushFirst, sync]);

  const pick = useCallback(
    (id: string) => {
      if (!flushFirst()) return sync();
      focus.current = true;
      if (!open(id, true)) show(emptyDraft());
      sync();
    },
    [flushFirst, open, show, sync],
  );
  const newProject = useCallback(() => {
    if (!flushFirst()) return sync();
    focus.current = true;
    show(emptyDraft());
    sync();
  }, [flushFirst, show, sync]);

  /**
   * The projects menu's actions on any listed project (spec 074 FR-014 to FR-016); each returns why it did not happen.
   *
   * # Performance & Risk Budget
   * - Tier: P2 (one click)
   * - Complexity: O(P) where P = saved projects, the store's index
   * - Cyclomatic Complexity (CC): rename 6, duplicate 5, remove 6, the restore it returns 5, measured with ESLint's complexity rule; target <= 10
   * - Branch Coverage: not measured by node --test; e2e projects-menu.spec.ts reaches each branch; target >= 70%
   * - CRAP Score: at most 6.0 at full coverage; threshold <= 15
   * - Caching: none
   */
  const isOpen = (id: string) => saved(tab.current!.record) && tab.current!.record.id === id;
  const rename = useCallback(
    (id: string, name: string): string | null => {
      if (isOpen(id)) {
        const r = change((current) => ({ ...current, name }));
        return !r ? FIRST : r.ok ? null : reasonOf(r);
      }
      const m = store.get(id);
      const r: WriteResult = m ? store.write(m, { ...m, name }) : { ok: false, reason: "deleted" };
      sync();
      return r.ok ? null : reasonOf(r);
    },
    [change, sync],
  );
  const duplicate = useCallback(
    (id: string): string | null => {
      const r = isOpen(id) && !flushFirst() ? null : store.duplicate(id);
      sync();
      if (!r) return FIRST;
      return r.ok ? null : reasonOf(r);
    },
    [flushFirst, sync],
  );
  const remove = useCallback(
    (id: string): { error: string } | { restore: () => string | null } => {
      const r = flushFirst() ? store.remove(id) : null;
      if (!r || !r.ok) {
        sync();
        return { error: r ? reasonOf(r) : FIRST };
      }
      const wasOpen = isOpen(id);
      if (wasOpen) {
        focus.current = true;
        show(emptyDraft());
      }
      sync();
      return {
        restore: () => {
          const back = r.restore();
          const t = tab.current!;
          if (!back.ok) {
            sync();
            return REASONS.storage;
          }
          // Reopened only while the empty project that replaced it is untouched.
          if (wasOpen && !saved(t.record) && t.record.text === "") {
            focus.current = true;
            show(back.record);
          }
          sync();
          return null;
        },
      };
    },
    [flushFirst, show, sync],
  );
  const tookFocus = useCallback(() => {
    focus.current = false;
  }, []);

  // The notices' choices (FR-044).
  const keepMine = useCallback(() => {
    const t = tab.current!;
    if (t.notice?.kind !== "conflict") return;
    const r = store.keepMine(t.notice.mine);
    t.notice = null;
    if (r.ok) adopt(r.record);
    else fail(r, t.record);
    sync();
  }, [adopt, fail, sync]);
  const loadTheirs = useCallback(() => {
    const t = tab.current!;
    if (!saved(t.record)) return;
    const r = store.loadTheirs(t.record.id);
    t.notice = null;
    if (r.ok) {
      t.history.external(r.record, ["model"]);
      t.redoable = 0;
      t.lastGood = r.record.project?.drawn ?? r.record.text;
      adopt(r.record);
    } else fail(r, t.record);
    sync();
  }, [adopt, fail, sync]);
  const saveAsNew = useCallback(() => {
    const t = tab.current!;
    const held = t.notice?.kind === "deleted" ? t.notice.held : t.record;
    const r = store.create({ name: held.name, text: held.text, project: held.project });
    if (r.ok) show(r.record);
    else fail(r, held);
    sync();
  }, [show, fail, sync]);
  const discardUnreadable = useCallback(() => {
    const t = tab.current!;
    if (!saved(t.record)) return;
    const r = store.discardProject(t.record.id);
    if (r.ok) show(r.record);
    else fail(r, t.record);
    sync();
  }, [show, fail, sync]);
  const dismiss = useCallback(() => {
    tab.current!.notice = null;
    sync();
  }, [sync]);

  // Another tab saved: end this tab's burst, then take the stored record and redraw at once (research R7, FR-043).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      const t = tab.current!;
      if (e.key === INDEX_KEY || e.key === null) return sync();
      if (!saved(t.record) || e.key !== MODEL_KEY + t.record.id) return sync();
      const before = t.record;
      const r = t.history.flush();
      if (r && !r.ok) {
        fail(r, before);
        return sync();
      }
      const taken = takenFrom(before);
      if (taken) {
        t.notice = taken;
        return sync();
      }
      const stored = store.get(before.id)!;
      const [a, b] = [before.project?.architecture, stored.project?.architecture];
      const parts: Part[] = stored.text !== before.text ? ["model"] : a?.text !== b?.text ? ["architecture"] : ["positions"];
      t.history.external(stored, parts);
      if (parts[0] !== "positions") t.redoable = 0;
      t.lastGood = stored.project?.drawn ?? stored.text;
      adopt(stored);
      sync();
    };
    const onHide = () => tab.current?.history.flush();
    // Closing or reloading on a text that is not saved asks first, as long as the person has not chosen.
    const onLeave = (e: BeforeUnloadEvent) => {
      onHide();
      if (["conflict", "deleted", "storage"].includes(tab.current?.notice?.kind ?? "")) e.preventDefault();
    };
    // A #project= typed or followed in this tab opens that project (FR-020); the app's own address writes fire no event.
    const onHash = () => {
      const { id, side } = address();
      const t = tab.current!;
      if (!id) return;
      if (t.record.id === id) {
        t.side = side;
        flushFirst();
      } else if (flushFirst() && !open(id, true)) show(emptyDraft());
      sync();
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("storage", onStorage);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onLeave);
      window.removeEventListener("hashchange", onHash);
    };
  }, [adopt, fail, sync, flushFirst, open, show]);

  useEffect(() => () => {
    if (redrawTimer.current) clearTimeout(redrawTimer.current);
  }, []);

  const t = tab.current!;
  // The baseline while nothing has drawn, made once, so the view is not recomputed on every render.
  const baseline = useMemo(() => engine.initialState(), [engine]);
  const doc = t.shown ?? baseline;
  const view = useMemo(() => projectView(doc), [doc]);
  const stats = useMemo(() => metrics(doc, view), [doc, view]);
  const current = saved(t.record) ? t.record.id : null;
  const projects: ProjectRow[] = store.list().map((m: Summary) => ({
    id: m.id,
    name: m.name,
    updatedAt: m.updatedAt,
    open: m.id === current,
    practice: !m.practice ? null : m.practice.status === "running" || m.practice.status === "paused" ? "active" : "finished",
  }));

  return {
    record: t.record,
    saved: saved(t.record),
    on: architectureOn(t.record) && !t.unreadable,
    opened: t.opened,
    behind: t.behind,
    shown: t.shown,
    notice: t.notice,
    storageOk: t.storageOk,
    readOnly: t.readOnly,
    unreadable: t.unreadable,
    projects,
    savedState: savedState(t),
    status: t.status,
    names: t.names,
    namesText: t.namesText,
    side: t.side,
    showSide,
    serial: t.serial,
    focus: focus.current,
    tookFocus,
    rename,
    duplicate,
    remove,
    // A burst under way is a step too: undo ends it first.
    canUndo: !t.readOnly && (t.history.size() > 0 || (saved(t.record) && t.record.text !== t.base?.text)),
    canRedo: t.redoable > 0,
    doc,
    view,
    stats,
    type,
    flush,
    commit,
    undo,
    redo,
    addArchitecture,
    hideArchitecture,
    pick,
    newProject,
    keepMine,
    loadTheirs,
    saveAsNew,
    discardUnreadable,
    dismiss,
  };
}
