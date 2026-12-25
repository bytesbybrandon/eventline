import { encodeShare, type ArchDocument } from "@/lib/archline";

export const SHARE_PREFIX = "#m=";
export const SHARE_LIMIT = 6000;

/**
 * A share link holds the saved shape of the document (its model as eventline text, translated again when opened).
 * The timeline travels too, unless `page` plus the hash would then pass the limit.
 */
export function shareHash(doc: ArchDocument, page: string): string {
  const full = `${SHARE_PREFIX}${encodeShare(doc)}`;
  return page.length + full.length <= SHARE_LIMIT ? full : `${SHARE_PREFIX}${encodeShare({ ...doc, history: null })}`;
}
