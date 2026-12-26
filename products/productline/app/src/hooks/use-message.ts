import { useCallback, useEffect, useRef, useState } from "react";
import { isStill } from "@/hooks/use-peeling";

/**
 * The message box: what the visitor typed, and the example typed in for them when they ask, or when they scroll on without answering.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every key in the message box)
 * - Complexity: O(1), plus what onWrite does
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its callbacks 4; target <= 12
 * - Branch Coverage: e2e-frontline only; not measured by node --test; target >= 80%
 * - CRAP Score: 4.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function useMessage(example: string, onWrite: (text: string) => void) {
  const [value, setValue] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const typing = useRef(0);
  const own = useRef(false); // once someone has typed, the words are theirs, even if they delete them
  useEffect(() => () => clearInterval(typing.current), []);

  const write = useCallback((text: string) => { setValue(text); onWrite(text); }, [onWrite]);
  const type = useCallback((text: string) => {
    own.current = true;
    clearInterval(typing.current);
    write(text);
  }, [write]);
  const fill = useCallback((atOnce = isStill()) => {
    own.current = true;
    clearInterval(typing.current);
    if (atOnce) return write(example);
    let n = 0;
    typing.current = window.setInterval(() => {
      write(example.slice(0, ++n));
      if (n === example.length) clearInterval(typing.current);
    }, 24);
  }, [example, write]);
  const passed = useCallback(() => {
    if (own.current) return;
    const busy = document.activeElement === box.current && box.current!.getBoundingClientRect().bottom > 0;
    if (!busy) fill();
  }, [fill]);
  return { value, box, type, fill, passed };
}
