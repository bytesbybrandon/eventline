import { createProjectStore, type ProjectStore, type StoreDeps } from "productline-project";
import { parse } from "@/lib/archline";
// A type only, so no view module comes with it.
import type { Notice } from "@/lib/notice";

export type { Notice };

/**
 * Browser storage, looked up on every call: a browser that blocks it throws inside the store's own try,
 * which gives a `storage` result and notice, not a crash at startup (spec 071 research R10).
 */
const storage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
  removeItem: (key: string) => localStorage.removeItem(key),
  key: (index: number) => localStorage.key(index),
  get length() {
    return localStorage.length;
  },
};

export const storeDeps: StoreDeps = { parse, now: Date.now, uuid: () => crypto.randomUUID() };

// The scheduler createHistory needs: it returns the function that cancels the timer.
export const schedule = (fn: () => void, ms: number) => {
  const t = setTimeout(fn, ms);
  return () => clearTimeout(t);
};

export const projectStore: ProjectStore = createProjectStore(storage, storeDeps);

// The store's record keys, for telling which `storage` events concern the open project; only the store writes them.
export const MODEL_KEY = "eventline.app.v1.model.";
export const INDEX_KEY = "eventline.app.v1.index";
