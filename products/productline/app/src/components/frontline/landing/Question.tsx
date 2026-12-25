import type { ReactNode } from "react";
import type { Refusal } from "@/lib/frontline";
import type { useMessage } from "@/hooks/use-message";
import { isStill } from "@/hooks/use-peeling";

interface Props { refusal: Refusal; written: string; message: ReturnType<typeof useMessage>; children: ReactNode }

/**
 * The question about the refusal with no message, and what the answer wrote in the model (spec 076 US2).
 * The engine says on which line that is, so nothing shows until it has read the answer.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 4 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 4.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function Question({ refusal, written, message, children }: Props) {
  const read = refusal.message !== null;
  return (
    <div className="ask">
      <p className="ask__line">Line {refusal.line}: {refusal.reason}, reject {refusal.code}</p>
      <h2 id="ask-h" tabIndex={-1}>The model says no. The screen says nothing.</h2>
      <p>
        A member who already has too many tools out tries to reserve another. The model refuses, and nobody has written what the member reads.{" "}
        {isStill() ? "Write it yourself, or take an example." : "Write it yourself, or keep scrolling for an example."}
      </p>
      <form onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="said">What should the screen say?</label>
        <textarea id="said" ref={message.box} rows={3} maxLength={140} autoComplete="off" value={message.value} onChange={(e) => { performance.mark("pl:key"); message.type(e.target.value); }} />
        <div className="ask__do">
          {read ? children : <button type="button" className="btn" onClick={() => { message.box.current?.focus({ preventScroll: true }); message.fill(); }}>Write one for me</button>}
        </div>
        {read && <p className="ask__kept">Now on line {refusal.messageLine} of the model: <code>{written}</code></p>}
      </form>
    </div>
  );
}
