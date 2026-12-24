import type { ReadModel } from "@/lib/archline";

/** Fields that every one of these read models is looked up by, so a store holding them all can be sharded by one. */
export const commonFields = (readModels: ReadModel[]) =>
  readModels.length ? readModels[0].params.filter((p) => readModels.every((r) => r.params.includes(p))) : [];
