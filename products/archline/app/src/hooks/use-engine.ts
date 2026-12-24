import { createContext, useContext } from "react";
import type { Archline } from "@/lib/archline";

export const EngineContext = createContext<Archline | null>(null);

/** The engine built in main.tsx. */
export function useEngine(): Archline {
  const engine = useContext(EngineContext);
  if (!engine) throw new Error("useEngine needs an EngineContext provider");
  return engine;
}
