import { decodeShare, encodeDocument, parse, webDocumentStore, type ArchDocument } from "@/lib/archline";
import { keepRejected } from "@/lib/rejected-document";
import { reportError } from "@/lib/report-error";
import { SHARE_PREFIX, shareHash } from "@/lib/share-link";

export const STORAGE_KEY = "archline.document";

// Storage is looked up on every call, so a browser that blocks it gives a failed result, not a crash at startup.
const store = webDocumentStore(() => localStorage, { parse });
const STORAGE_FAILURES = ["storage-unavailable", "storage-full"];

export interface Notice {
  tone: "info" | "error";
  message: string;
}

export interface InitialLoad {
  doc: ArchDocument;
  /** A valid document that was in storage but got replaced by a share link; kept for undo. */
  previous?: ArchDocument;
  notice?: Notice;
  storageAvailable: boolean;
}

/** Returns false when storage is full or unavailable; the app keeps working in memory. */
export function saveDocument(doc: ArchDocument): boolean {
  const r = store.save(STORAGE_KEY, doc);
  if (!r.ok) reportError(r.error, "the document couldn't be saved");
  return r.ok;
}

export function shareHashFromLocation(): string | null {
  const hash = window.location.hash;
  return hash.startsWith(SHARE_PREFIX) ? hash.slice(SHARE_PREFIX.length) : null;
}

export function clearShareHash() {
  const url = window.location.pathname + window.location.search;
  window.history.replaceState(null, "", url);
}

/** `baseline` is what opens when nothing valid is saved or shared. */
export function loadInitial(baseline: ArchDocument): InitialLoad {
  const stored = store.load(STORAGE_KEY);
  const storageAvailable = stored.ok || !STORAGE_FAILURES.includes(stored.error.code);
  if (!storageAvailable) reportError(stored.error, "browser storage couldn't be read");

  let storedDoc: ArchDocument | undefined;
  let storedNotice: Notice | undefined;
  if (stored.ok) storedDoc = stored.value ?? undefined;
  else if (storageAvailable) {
    keepRejected(STORAGE_KEY);
    storedNotice = {
      tone: "error",
      message: `Your saved document couldn't be restored, so the baseline is shown. ${stored.error.message}`,
    };
  }

  const hash = shareHashFromLocation();
  if (hash !== null) {
    clearShareHash();
    const r = decodeShare(hash);
    if (r.ok) {
      return {
        doc: r.value,
        previous: storedDoc,
        notice: {
          tone: "info",
          message: storedDoc
            ? "Opened a shared document. Undo returns to the one you had before."
            : "Opened a shared document.",
        },
        storageAvailable,
      };
    }
    return {
      doc: baseline,
      previous: storedDoc,
      notice: { tone: "error", message: `The share link couldn't be opened, so the baseline is shown. ${r.error.message}` },
      storageAvailable,
    };
  }

  if (storedDoc) return { doc: storedDoc, storageAvailable };
  return { doc: baseline, notice: storedNotice, storageAvailable };
}

export function shareUrl(doc: ArchDocument): string {
  const { origin, pathname, search } = window.location;
  const page = `${origin}${pathname}${search}`;
  return `${page}${shareHash(doc, page)}`;
}

export function downloadDocument(doc: ArchDocument) {
  // The saved shape, so the file opens again through decodeDocument.
  const blob = new Blob([encodeDocument(doc)], { type: "application/json" });
  const name = doc.draft?.source?.name ?? "baseline";
  const slug = String(name).replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `archline-${slug}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
