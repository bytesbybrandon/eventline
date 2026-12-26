import { useMemo, useState } from "react";
import { readTokens, type Theme, type Tokens } from "@/lib/frontline-design";

export interface Look {
  /** What the engine reads in the model's tokens file, or null without one. */
  read: Tokens | null;
  /** The plain theme was picked over the file. */
  plain: boolean;
  setPlain: (plain: boolean) => void;
  /** The values to draw with; null is frontline's plain theme. */
  theme: Theme | null;
}

/** The look of the full design (spec 083 FR-006): the model's tokens file, or the plain theme. */
export function useLook(tokens: string | null): Look {
  const [plain, setPlain] = useState(false);
  const read = useMemo(() => (tokens === null ? null : readTokens(tokens)), [tokens]);
  return { read, plain, setPlain, theme: plain ? null : read?.theme ?? null };
}
