import { useEffect, useLayoutEffect, useState } from "react";
import { useKeptModel } from "@/hooks/use-kept-model";
import { createModels, ownStorage, theirKey, tokenBox } from "@/lib/frontline-models";
import { acceptImport, createSession, createStore, modelName, uuidv7 } from "@/lib/frontline-store";
import { readTokens } from "@/lib/frontline-design";
import starter from "@/examples/frontline/starter.dsl?raw";

// Looked up on every call: a browser that blocks storage throws inside the store's own try, and the page says the model is not kept.
const box = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
  removeItem: (key: string) => localStorage.removeItem(key),
  key: (i: number) => localStorage.key(i),
  get length() { return localStorage.length; },
};

const schedule = (fn: () => void, ms: number) => {
  const timer = setTimeout(fn, ms);
  return () => clearTimeout(timer);
};

/** Saves a text as a file of this name through the browser (spec 082 FR-005). */
export function download(file: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/**
 * The page's saved models (spec 082): the controller over this browser's storage, saved at once when the page is hidden, following
 * other tabs, and asking before the page closes on a text that is not kept.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view hook; the work per key is createModels' type)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its handlers at most 3; target <= 15
 * - Branch Coverage: e2e-frontline only; the decisions are in frontline-models.ts, under node --test; target >= 70%
 * - CRAP Score: 3.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function useModels(examples: Record<string, string>, exampleTokens: Record<string, string>, at: string | null) {
  const kept = useKeptModel();
  const [, draw] = useState({});
  const [models] = useState(() => {
    const store = createStore(ownStorage(box), { now: Date.now, uuid: () => uuidv7(Date.now(), (n) => crypto.getRandomValues(new Uint8Array(n))) });
    return createModels({
      store, schedule, examples, starter, createSession, modelName, acceptImport, exampleTokens, readTokens, tokens: tokenBox(box),
      takeLanding: () => {
        const text = kept.read();
        if (text !== null) kept.clear();
        return text;
      },
      onChange: () => draw({}),
    });
  });
  // Not while rendering: React may throw a render away, and this takes the landing page's edit out of its storage and keeps a copy.
  useLayoutEffect(() => models.start(at), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const hidden = () => { if (document.visibilityState === "hidden") models.flush(); };
    const leaving = (e: BeforeUnloadEvent) => {
      models.flush();
      if (models.atRisk()) e.preventDefault();
    };
    // A null key is the whole storage cleared.
    const other = (e: StorageEvent) => { if (e.key === null || theirKey(e.key)) models.elsewhere(); };
    document.addEventListener("visibilitychange", hidden);
    addEventListener("pagehide", models.flush);
    addEventListener("beforeunload", leaving);
    addEventListener("storage", other);
    return () => {
      models.flush(); // another page of the site opens without a pagehide
      document.removeEventListener("visibilitychange", hidden);
      removeEventListener("pagehide", models.flush);
      removeEventListener("beforeunload", leaving);
      removeEventListener("storage", other);
    };
  }, [models]);
  return models;
}
