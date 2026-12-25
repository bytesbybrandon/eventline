import { useMemo } from "react";
import type { ArchDocument } from "@/lib/archline";
import { shareHash } from "@/lib/share-link";

/** The link that opens a design in the app. The router adds the base path to `to`; the share limit counts the full address. */
export const useAppLink = (doc: ArchDocument) =>
  useMemo(() => `/app${shareHash(doc, `${window.location.origin}${import.meta.env.BASE_URL}app`)}`, [doc]);
