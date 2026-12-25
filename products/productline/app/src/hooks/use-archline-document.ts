import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { metrics, project, decodeShare, type ArchDocument, type Archline } from "@/lib/archline";
import { useEngine } from "@/hooks/use-engine";
import { SHARE_LIMIT } from "@/lib/share-link";
import {
  clearShareHash,
  downloadDocument,
  loadInitial,
  saveDocument,
  shareHashFromLocation,
  shareUrl,
  type InitialLoad,
  type Notice,
} from "@/lib/persistence";

export type { Notice };

const HISTORY_LIMIT = 100;

interface History {
  past: ArchDocument[];
  present: ArchDocument;
  future: ArchDocument[];
}

type Action = { type: "commit"; doc: ArchDocument } | { type: "undo" } | { type: "redo" };

function reducer(h: History, a: Action): History {
  switch (a.type) {
    case "commit":
      if (a.doc === h.present) return h;
      return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present: a.doc, future: [] };
    case "undo":
      if (!h.past.length) return h;
      return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
    case "redo":
      if (!h.future.length) return h;
      return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
  }
}

// Read storage and the share link once each time the app opens, including when returning from the site.
let initialLoad: InitialLoad | null = null;
const getInitialLoad = (engine: Archline) => (initialLoad ??= loadInitial(engine.initialState()));

const shareLinkFor = (doc: ArchDocument) => ({ url: shareUrl(doc), limit: SHARE_LIMIT });

export function useArchlineDocument(onNotice: (n: Notice) => void) {
  const engine = useEngine();
  const [history, dispatch] = useReducer(reducer, undefined, () => {
    const init = getInitialLoad(engine);
    return { past: init.previous ? [init.previous] : [], present: init.doc, future: [] };
  });
  const [storageOk, setStorageOk] = useState(() => getInitialLoad(engine).storageAvailable);
  const noticeRef = useRef(onNotice);
  noticeRef.current = onNotice;

  const doc = history.present;
  const view = useMemo(() => project(doc), [doc]);
  const stats = useMemo(() => metrics(doc, view), [doc, view]);

  // Startup notice (share link, rejected saved document, unavailable storage).
  useEffect(() => {
    const init = getInitialLoad(engine);
    if (init.notice) noticeRef.current(init.notice);
    if (!init.storageAvailable) {
      noticeRef.current({
        tone: "error",
        message: "Browser storage is unavailable. archline keeps working in memory; export to keep your work.",
      });
    }
    return () => {
      initialLoad = null;
    };
  }, [engine]);

  // Autosave every change.
  const warnedRef = useRef(!getInitialLoad(engine).storageAvailable);
  useEffect(() => {
    const saved = saveDocument(doc);
    setStorageOk(saved);
    if (!saved && !warnedRef.current) {
      warnedRef.current = true;
      noticeRef.current({
        tone: "error",
        message: "Couldn't save to browser storage (full or unavailable). Your work stays in memory; export to keep it.",
      });
    }
    if (saved) warnedRef.current = false;
  }, [doc]);

  // A share link opened while the app is already running.
  useEffect(() => {
    const onHash = () => {
      const hash = shareHashFromLocation();
      if (hash === null) return;
      clearShareHash();
      const r = decodeShare(hash);
      if (r.ok) {
        dispatch({ type: "commit", doc: r.value });
        noticeRef.current({ tone: "info", message: "Opened a shared document. Undo returns to the previous one." });
      } else {
        noticeRef.current({ tone: "error", message: `The share link couldn't be opened; nothing changed. ${r.error.message}` });
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const commit = useCallback((next: ArchDocument) => dispatch({ type: "commit", doc: next }), []);
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);

  return {
    doc,
    view,
    stats,
    commit,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    storageOk,
    exportDocument: () => downloadDocument(doc),
    shareLinkFor,
  };
}
