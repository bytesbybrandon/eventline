import { reportError } from "@/lib/report-error";

export const REJECTED_KEY = "archline.document.rejected";

/** Keeps a copy of the saved text under `key` that the engine refused, so nothing the user made is lost. Not a document store. */
export function keepRejected(key: string) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) window.localStorage.setItem(REJECTED_KEY, raw);
  } catch (error) {
    reportError(error, "the rejected document couldn't be kept");
  }
}
