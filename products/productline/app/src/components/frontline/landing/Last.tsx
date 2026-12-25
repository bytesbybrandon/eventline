import { useRef } from "react";
import { Link } from "react-router-dom";
import { Film } from "@/components/frontline/landing/Film";
import { leftWords, type Gap } from "@/lib/frontline-gaps";

/** The last line under one strip of film per gap, and the way into the app (spec 076 US3, US4). */
export function Last({ gaps, left, onAll }: { gaps: Gap[]; left: number; onAll: () => void }) {
  const app = useRef<HTMLAnchorElement>(null);
  return (
    <section className="last" aria-labelledby="last-h">
      <div className="last__top">
        <h2 id="last-h">Nothing left&nbsp;out.</h2>
        <div className="strips" aria-hidden="true">{gaps.map((g) => <div className="strip" data-gap={g.key} key={g.key}><Film /></div>)}</div>
      </div>
      <div className="last__go">
        <p>{left ? `${leftWords(left)} in the tool library. They stay red until someone answers them.` : "Every gap in the tool library has an answer, and the app opens with them filled in."}</p>
        <div>
          {left > 0 && <button type="button" className="btn btn--film" onClick={() => { onAll(); app.current?.focus({ preventScroll: true }); }}>Peel off the rest</button>}{" "}
          <Link className="btn btn--ink" ref={app} to="/app/?model=tool-library">Open the app</Link>
        </div>
      </div>
      <dl className="facts">
        <div><dt>Made for</dt><dd>Engineers who have an event model and no designer.</dd></div>
        <div><dt>Also does</dt><dd>Suggests screens where the model names none, with the lines to copy into it.</dd></div>
        <div><dt>Leaves alone</dt><dd>Your model, which stays in your browser with no sign-in. It doesn't draw freehand or write React.</dd></div>
      </dl>
    </section>
  );
}
