import { reportError } from "@/lib/report-error";

// The tool library as the landing page left it, for this tab (spec 076 FR-017): the page writes it and the app opens it.
const KEY = "frontline.tool-library";

function trying<T>(what: string, run: (store: Storage) => T): T | null {
  try {
    return run(window.sessionStorage);
  } catch (error) {
    // Storage is unavailable: the app opens the model as it ships.
    reportError(error, what);
    return null;
  }
}

const kept = {
  read: () => trying("the edited model couldn't be read", (s) => s.getItem(KEY)),
  keep: (text: string) => trying("the edited model couldn't be kept", (s) => s.setItem(KEY, text)),
  clear: () => trying("the edited model couldn't be cleared", (s) => s.removeItem(KEY)),
};

export const useKeptModel = () => kept;
