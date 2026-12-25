import { Link } from "react-router-dom";
import { kindIcon } from "@/components/archline/KindIcon";
import { EVENTLINE_DOCS, EVENTLINE_REPO } from "./SiteHeader";
import type { System } from "./systems";

/** For people who already write eventline: what each piece of a model turns into. */
export function ModelSource({ system }: { system: System }) {
  const lineCount = system.model.split(/\r?\n/).filter((l) => l.trim()).length;
  return (
    <section aria-labelledby="source" className="al-wrap py-24 lg:py-36">
      <h2 id="source" className="al-display max-w-[18ch] text-[clamp(2.5rem,5.4vw,5.5rem)]">
        The whole {system.noun} is {lineCount} lines of eventline.
      </h2>
      {/* Each piece of the model, a line across, and the part it becomes */}
      <ul className="mt-14 space-y-12 lg:mt-20 lg:space-y-9">
        {system.source.map((p) => {
          const Icon = kindIcon(p.kind);
          return (
            <li key={p.part} className="grid items-center gap-x-6 gap-y-5 lg:grid-cols-[auto_minmax(3rem,1fr)_15rem_minmax(0,24rem)]">
              <pre
                tabIndex={0}
                role="group"
                aria-label={`eventline text for ${p.part}`}
                className="overflow-x-auto font-mono text-[0.95rem] leading-7 sm:text-lg sm:leading-8 lg:w-[27rem]"
              >
                {p.code}
              </pre>
              <span className="hidden h-px bg-primary lg:block" aria-hidden="true" />
              <span className="flex h-20 w-60 items-center justify-between rounded-xl border-2 border-primary bg-card px-5 text-xl font-semibold">
                {p.part}
                <Icon className="h-5 w-5 text-primary" strokeWidth={1.6} aria-hidden="true" />
              </span>
              <p className="max-w-lg leading-relaxed lg:pl-6">{p.becomes}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-16 flex flex-wrap gap-x-8 gap-y-3 text-lg">
        <Link to="/docs/getting-started" className="al-link">Import your model</Link>
        <a href={EVENTLINE_DOCS} target="_blank" rel="noreferrer" className="al-link">Learn eventline</a>
        <a href={EVENTLINE_REPO} target="_blank" rel="noreferrer" className="al-link">eventline on GitHub</a>
      </p>
    </section>
  );
}
