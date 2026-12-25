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
}

const saved = (r: ProjectRecord | Draft): r is ProjectRecord => typeof r.id === "string";
const architectureOn = (r: ProjectRecord | Draft) => r.project?.architecture?.on === true;
const emptyDraft = (): Draft => ({ name: modelName(""), text: "" });
const projectHash = (id: string) => `#project=${encodeURIComponent(id)}`;
const hashId = () => {
  const m = /^#project=(.+)$/.exec(window.location.hash);
  return m ? decodeURIComponent(m[1]) : null;
};

/**
 * One tab's project: the record on screen, the base every write starts from, the diagram and the one undo list,
 * all through productline's store (spec 071 FR-020 to FR-044, data-model.md Tab state).
 * State lives in a ref, because the store's history calls back into it from timers; `sync` renders it.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every key and every Architecture change)
 * - Complexity: O(T) per redraw where T = model text length (the parse), once per 140 ms pause
 * - Cyclomatic Complexity (CC): each inner function is counted on its own below 10; target <= 15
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
    if (!architectureOn(t.record) || t.unreadable) {
      t.opened = null;
      return;
    }
    const r = t.record;
    const o = openArchitecture({ ...(r as ProjectRecord), project: { ...r.project!, drawn: t.lastGood ?? undefined } }, { parse });
    t.opened = o;
    if (o?.ok) {
      t.shown = o.doc;
      if (o.from === "text") t.lastGood = r.text;
    }
    // Parsed again only when the text did not draw, once per pause, never per render.
    if (o && o.from !== "text") {
      const now = translate(r.text, parse);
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
      };
      if (saved(record)) {
        store.setMeta({ last: record.id });
        window.history.replaceState(null, "", projectHash(record.id));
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
    if (!open(hashId(), true) && !open(typeof last === "string" ? last : null, false)) show(emptyDraft());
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
    window.history.replaceState(null, "", projectHash(r.record.id));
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
      if (t.readOnly || !flushFirst()) return sync();
      const current = ensureSaved();
      if (!current) return sync();
      const after = make(tab.current!.record as ProjectRecord);
      const r = store.write(t.base ?? current, after);
      if (r.ok) {
        t.history.change(tab.current!.record as ProjectRecord, after);
        t.redoable = 0;
        adopt(r.record);
      } else fail(r, after);
      sync();
    },
    [flushFirst, ensureSaved, adopt, fail, sync],
  );

  const addArchitecture = useCallback(() => change((r) => turnOn(r)), [change]);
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
      if (!open(id, true)) show(emptyDraft());
      sync();
    },
    [flushFirst, open, show, sync],
  );
  const newProject = useCallback(() => {
    if (!flushFirst()) return sync();
    show(emptyDraft());
    sync();
  }, [flushFirst, show, sync]);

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
      const stored = store.get(before.id!);
      if (!stored) {
        t.notice = { kind: "deleted", held: before as ProjectRecord };
        return sync();
      }
      const [a, b] = [before.project?.architecture, stored.project?.architecture];
      const parts: Part[] = stored.text !== before.text ? ["model"] : a?.text !== b?.text ? ["architecture"] : ["positions"];
      t.history.external(stored, parts);
      if (parts[0] !== "positions") t.redoable = 0;
      t.lastGood = stored.project?.drawn ?? stored.text;
      adopt(stored);
      sync();
    };
    const onHide = () => tab.current?.history.flush();
    // A #project= typed or followed in this tab opens that project (FR-020); the app's own address writes fire no event.
    const onHash = () => {
      const id = hashId();
      const t = tab.current!;
      if (!id || (saved(t.record) && t.record.id === id)) return;
      if (flushFirst() && !open(id, true)) show(emptyDraft());
      sync();
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("storage", onStorage);
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pagehide", onHide);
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
  const projects: Summary[] = store.list().filter((m) => !m.practice);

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
